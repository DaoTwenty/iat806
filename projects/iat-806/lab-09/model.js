// Model class, taken from the starter scripts, merged into single class
// possibility to switch between providers

import * as webllm from "https://cdn.jsdelivr.net/npm/@mlc-ai/web-llm@0.2.86/+esm";

const PROVIDER = {
  webllm: 'WebLLM',
  openrouter: 'Openrouter',
  ollama: 'Ollama'
};
let MODEL;
let API_URL;
let engine = null;

const OLLAMA_HOST = "localhost";

class ModelAPI {

    constructor(provider) {
        this.provider = PROVIDER.openrouter;

        this.provider_select = document.querySelector('#provider');
        this.provider_select.value = this.provider;

        this.key_input = document.querySelector('#key');
    }

    setup(provider) {
        this.provider = provider;
        this.key_input.style.display = this.provider === PROVIDER.openrouter ? 'block' : 'none';
        switch (this.provider) {
            case PROVIDER.webllm:
                MODEL = "Llama-3.2-3B-Instruct-q4f16_1-MLC";
                this.model_ready = true;
                break;
            case PROVIDER.openrouter:
                API_URL = "https://openrouter.ai/api/v1/chat/completions";
                MODEL = "google/gemma-4-31b-it:free";
                this.model_ready = true;
                break;
            case PROVIDER.ollama:
                API_URL = `http://${OLLAMA_HOST}:11434/v1/chat/completions`;
                MODEL = "qwen2.5:7b";
                this.model_ready = true;
                break;
            default:
                console.log(`Invalid model provider: ${this.provider}`);
                this.model_ready = false;
        }
    }

    async chat(prompt) {
        if (this.model_ready) {
            switch (this.provider) {
                case PROVIDER.webllm:
                    return await chat_webllm(prompt);
                case PROVIDER.openrouter:
                    return await chat_openrouter(prompt);
                case PROVIDER.ollama:
                    return await chat_ollama(prompt);
                default:
                    return;
            }
        }
    }

}

async function chat_webllm(prompt) {
  // The first time: download and start the model, and show how far along it is.
  if (engine === null) {
    engine = await webllm.CreateMLCEngine(MODEL, {
      initProgressCallback: (report) => {
        document.querySelector("#output").textContent = report.text;
      },
    });
  }

  const reply = await engine.chat.completions.create({
    messages: [{ role: "user", content: prompt }],
    temperature: 0, // deterministic: same question should get the same answer every time
  });
  return reply.choices[0].message.content;
}

async function chat_openrouter(prompt) {
  // Paste your key in the box on the page. Never type it into your code: your site is on GitHub.
  const key = document.querySelector("#key").value.trim();

  const response = await fetch(API_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: MODEL,
      messages: [{ role: "user", content: prompt }],
      temperature: 0, // deterministic: same question should get the same answer every time
    }),
  });

  const data = await response.json();
  if (!response.ok) throw new Error(data.error?.message || response.statusText);
  return data.choices[0].message.content;
}

window.ModelAPI = ModelAPI; // model.js is a module; main.js (a classic script) needs this on window to see it

async function chat_ollama(prompt) {
  const response = await fetch(API_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: MODEL,
      messages: [{ role: "user", content: prompt }],
      temperature: 0, // deterministic: same question should get the same answer every time
    }),
  });

  const data = await response.json();
  if (!response.ok) throw new Error(data.error?.message || response.statusText);
  return data.choices[0].message.content;
}