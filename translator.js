(() => {
  const MODEL = "gemini-3.5-flash-lite";
  const ENDPOINT = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`;
  const TARGETS = { de: "German", hi: "Hindi" };
  const TIMEOUT_MS = 60000;
  const ATTEMPTS = 2;

  const ENTRY = {
    type: "object",
    additionalProperties: false,
    required: ["key", "text"],
    properties: { key: { type: "string", minLength: 1 }, text: { type: "string", minLength: 1 } }
  };
  // Fixed request schema: this is the only shape ever sent to Gemini.
  const REQUEST_SCHEMA = {
    type: "object",
    additionalProperties: false,
    required: ["task", "sourceLanguage", "targetLanguage", "targetLanguageName", "strings"],
    properties: {
      task: { type: "string", enum: ["translate_ui_strings"] },
      sourceLanguage: { type: "string", enum: ["en"] },
      targetLanguage: { type: "string", enum: Object.keys(TARGETS) },
      targetLanguageName: { type: "string", enum: Object.values(TARGETS) },
      strings: { type: "array", minItems: 1, items: ENTRY }
    }
  };
  // Fixed response schema: Gemini is constrained to it and the result is validated again locally.
  const RESPONSE_SCHEMA = {
    type: "object",
    additionalProperties: false,
    required: ["targetLanguage", "translations"],
    properties: {
      targetLanguage: { type: "string", enum: Object.keys(TARGETS) },
      translations: { type: "array", minItems: 1, items: ENTRY }
    }
  };

  class TranslationError extends Error {
    constructor(key, params = {}) {
      super(globalThis.OTT.t(key, params));
      this.name = "TranslationError";
      this.key = key;
      this.retryable = false;
    }
  }
  const invalid = (detail) => {
    const error = new TranslationError("lang.errInvalid", { detail });
    error.retryable = true;
    return error;
  };

  // Minimal JSON Schema subset validator (type, enum, required, properties, items, additionalProperties, min*).
  function checkSchema(schema, value, path = "$") {
    const type = Array.isArray(value) ? "array" : value === null ? "null" : typeof value;
    if (schema.type && schema.type !== type) return `${path} must be ${schema.type}`;
    if (schema.enum && !schema.enum.includes(value)) return `${path} must be one of ${schema.enum.join(", ")}`;
    if (type === "string" && schema.minLength && value.length < schema.minLength) return `${path} is too short`;
    if (type === "array") {
      if (schema.minItems && value.length < schema.minItems) return `${path} has too few items`;
      for (let index = 0; index < value.length; index += 1) {
        const problem = schema.items && checkSchema(schema.items, value[index], `${path}[${index}]`);
        if (problem) return problem;
      }
    }
    if (type === "object" && schema.properties) {
      for (const key of schema.required || []) if (!(key in value)) return `${path}.${key} is required`;
      for (const key of Object.keys(value)) {
        if (!(key in schema.properties)) {
          if (schema.additionalProperties === false) return `${path}.${key} is not allowed`;
          continue;
        }
        const problem = checkSchema(schema.properties[key], value[key], `${path}.${key}`);
        if (problem) return problem;
      }
    }
    return "";
  }
  const toGeminiSchema = (schema) => {
    const result = { type: schema.type.toUpperCase() };
    if (schema.enum) result.enum = schema.enum;
    if (schema.required) result.required = schema.required;
    if (schema.items) result.items = toGeminiSchema(schema.items);
    if (schema.properties) {
      result.properties = Object.fromEntries(Object.entries(schema.properties).map(([key, value]) => [key, toGeminiSchema(value)]));
      result.propertyOrdering = Object.keys(schema.properties);
    }
    return result;
  };

  function buildRequest(code) {
    const EN = globalThis.OTT.i18n.EN;
    const request = {
      task: "translate_ui_strings",
      sourceLanguage: "en",
      targetLanguage: code,
      targetLanguageName: TARGETS[code],
      strings: Object.entries(EN).map(([key, text]) => ({ key, text }))
    };
    const problem = checkSchema(REQUEST_SCHEMA, request);
    if (problem) throw new TranslationError("lang.errInvalid", { detail: `request: ${problem}` });
    return request;
  }

  function validateResponse(data, code) {
    const EN = globalThis.OTT.i18n.EN;
    const { placeholders } = globalThis.OTT.i18n;
    const problem = checkSchema(RESPONSE_SCHEMA, data);
    if (problem) throw invalid(problem);
    if (data.targetLanguage !== code) throw invalid("targetLanguage mismatch");
    const strings = {};
    for (const { key, text } of data.translations) {
      if (!(key in EN)) throw invalid(`unexpected key ${key}`);
      if (key in strings) throw invalid(`duplicate key ${key}`);
      const value = text.trim();
      if (!value) throw invalid(`empty text for ${key}`);
      if (/[<>]/.test(value)) throw invalid(`markup in ${key}`);
      if (value.length > EN[key].length * 4 + 40) throw invalid(`text too long for ${key}`);
      if (placeholders(value).join("|") !== placeholders(EN[key]).join("|")) throw invalid(`placeholders changed in ${key}`);
      strings[key] = value;
    }
    const missing = Object.keys(EN).filter((key) => !(key in strings));
    if (missing.length) throw invalid(`missing keys (${missing.length})`);
    const keys = Object.keys(EN);
    const changed = keys.filter((key) => strings[key] !== EN[key]).length;
    if (changed < keys.length * 0.4) throw invalid("text was not translated");
    if (code === "hi" && keys.filter((key) => /[\u0900-\u097F]/.test(strings[key])).length < keys.length * 0.5) {
      throw invalid("text is not in Devanagari script");
    }
    return strings;
  }

  const SYSTEM_PROMPT = [
    "You translate user-interface strings for a subscription-tracking browser extension.",
    "The user message is a JSON object with task, sourceLanguage, targetLanguage, targetLanguageName and a strings array of {key, text}.",
    "Translate every text value from English into the target language. Return every key exactly once, unchanged.",
    "Keep placeholders such as {amount}, {name} or {count} exactly as written, character for character.",
    "Do not translate brand or product names (Netflix, Amazon Prime Video, JioHotstar, SonyLIV, ZEE5, Apple TV, YouTube Premium, Crunchyroll, Gemini) or the terms OTT, JSON, CSV, INR.",
    "Keep punctuation symbols such as ·, … and / . Do not add HTML, markdown or explanations. Keep each string short enough for a button or label.",
    "Respond only with JSON that matches the provided response schema, with targetLanguage set to the requested code."
  ].join("\n");

  async function callGemini(apiKey, request, fetchImpl) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
    let response;
    try {
      response = await fetchImpl(ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
        signal: controller.signal,
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
          contents: [{ role: "user", parts: [{ text: JSON.stringify(request) }] }],
          generationConfig: {
            temperature: 0,
            maxOutputTokens: 16384,
            responseMimeType: "application/json",
            responseSchema: toGeminiSchema(RESPONSE_SCHEMA)
          }
        })
      });
    } catch (error) {
      throw new TranslationError("lang.errNetwork");
    } finally {
      clearTimeout(timer);
    }
    if (response.status === 401 || response.status === 403 || response.status === 400) {
      const body = await response.json().catch(() => ({}));
      const message = String(body?.error?.message || "");
      if (response.status !== 400 || /api key/i.test(message)) throw new TranslationError("lang.errKey");
      throw new TranslationError("lang.errHttp", { status: response.status });
    }
    if (response.status === 429) throw new TranslationError("lang.errRate");
    if (!response.ok) throw new TranslationError("lang.errHttp", { status: response.status });
    const body = await response.json().catch(() => null);
    const candidate = body?.candidates?.[0];
    if (!candidate) throw invalid(body?.promptFeedback?.blockReason ? "request was blocked" : "no candidate returned");
    if (candidate.finishReason && candidate.finishReason !== "STOP") throw invalid(`generation ended: ${candidate.finishReason}`);
    const text = (candidate.content?.parts || []).map((part) => part.text || "").join("");
    try {
      return JSON.parse(text);
    } catch (error) {
      throw invalid("response is not valid JSON");
    }
  }

  async function translate(code, apiKey, fetchImpl = globalThis.fetch.bind(globalThis)) {
    if (!TARGETS[code]) throw new TranslationError("lang.errInvalid", { detail: "unsupported language" });
    const request = buildRequest(code);
    let lastError;
    for (let attempt = 0; attempt < ATTEMPTS; attempt += 1) {
      try {
        const data = await callGemini(apiKey, request, fetchImpl);
        const strings = validateResponse(data, code);
        return { version: globalThis.OTT.i18n.VERSION, model: MODEL, createdAt: new Date().toISOString(), strings };
      } catch (error) {
        lastError = error;
        if (!(error instanceof TranslationError) || !error.retryable) break;
      }
    }
    throw lastError;
  }

  globalThis.OTT = Object.assign(globalThis.OTT || {}, {
    translator: { MODEL, TARGETS, REQUEST_SCHEMA, RESPONSE_SCHEMA, TranslationError, buildRequest, checkSchema, toGeminiSchema, translate, validateResponse }
  });
})();
