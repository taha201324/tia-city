# TIA CITY — Local AI Team Setup

This setup uses OpenCode for specialist agents and Ollama for a local model. It does not need a paid API key, paid inference, subscription, or cloud account.

## Team roles

- TIA Director: technical planning and task delegation.
- Gameplay Engineer: movement, vehicles, pedestrians, traffic, and collisions.
- World/Graphics Engineer: city, tower, lighting, weather, shaders, and materials.
- Performance Engineer: LOD, draw calls, memory, and rendering measurements.
- QA Engineer: read-only test execution and evidence.
- Independent Reviewer: read-only code review.

All agents use the same local Qwen model. They are separate role-specific agents, not six different companies or six different frontier models. ChatGPT in the connected project conversation can separately provide project planning and GitHub review. Because this computer has 16 GB RAM and a CPU-only graphics setup, use only one implementation agent at a time.

## Requirements

- Windows 10 22H2 or later.
- Ollama for Windows.
- OpenCode CLI, which the Ollama launcher can offer to install the first time it is launched.
- The Qwen 3.5 2B model, approximately 2.7–3.1 GB for the model files.
- Internet only for downloading Ollama, OpenCode, and the model. Inference then runs locally.

The small 2B model is a starting point for bounded coding tasks. Local CPU inference may be slow and will not match a frontier cloud coding model.

## One-time installation

### 1. Install Ollama

Open the official Windows installer page:

https://ollama.com/download/windows

Or run this command in PowerShell:

    irm https://ollama.com/install.ps1 | iex

After installation, close PowerShell and open a new window. Confirm:

    ollama --version

### 2. Download the local model

Run:

    ollama pull qwen3.5:2b

The download is around 2.7–3.1 GB. No sign-in or API key is required for local inference.

### 3. Set the context length

Open the Ollama app settings and set the context length to 64K or higher, as recommended by OpenCode for coding agents. A larger context uses more memory. On a 16 GB PC, keep other heavy applications closed and avoid running multiple implementation agents in parallel.

### 4. Get the TIA CITY project

If you already have a local clone, open that existing tia-city folder. Otherwise, in PowerShell:

    git clone https://github.com/taha201324/tia-city.git
    cd tia-city

The project must contain opencode.json, AGENTS.md, and the .opencode/agents folder from the team setup PR.

### 5. Start the team

From the repository root, run:

    ollama launch opencode --model qwen3.5:2b

On first launch, Ollama can offer to install OpenCode if it is missing. Choose the local model. OpenCode reads the repository's opencode.json and loads tia-director as the default agent.

If OpenCode is already installed separately, the same command opens it with the selected Ollama model.

## First task to give the director

Start with a read-only audit. Paste:

    Read AGENTS.md, README.md, AUTONOMOUS_PROGRESS.md, and docs/GRAPHICS_STATUS.md. Inspect the current main branch and all existing open pull requests. Do not edit files, commit, push, or merge. Identify the three highest-priority reproducible issues in the current TIA CITY code, explain the evidence, and prepare one small task brief with exact files and tests.

After reviewing that report, ask the director to implement only the first approved task on a new feature branch. Then run QA and the independent reviewer before preparing a pull request.

## Safety and publishing

- Work on feature branches; never commit directly to main.
- The OpenCode configuration blocks git push, hard reset, clean, and checkout/switch directly to main.
- Unknown shell commands ask for permission.
- Environment files are blocked from reading and editing.
- Do not install extra packages or change dependencies without reviewing the request first.
- Do not connect any paid cloud model or billing-enabled API.
- Do not put GitHub tokens, passwords, or other credentials in prompts or repository files.
- The connected ChatGPT GitHub tools can review and publish approved PRs separately. OpenCode itself prepares the local branch and test evidence.

## Troubleshooting

- If PowerShell says ollama is not recognized, close and reopen PowerShell after installation.
- If the model is missing, run ollama pull qwen3.5:2b.
- If the launcher says OpenCode is missing, allow it to install the OpenCode CLI, or install the Windows x64 Desktop/CLI from the official OpenCode documentation.
- If the model is slow, use one implementation agent at a time. Do not switch to a paid cloud model just to work around local hardware limits.
