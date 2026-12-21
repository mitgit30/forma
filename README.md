# Forma

Forma is a chat-based studio for creating and editing images in everyday language. Describe an invitation, a product photo, a wallpaper, or another idea, then refine the result in the same conversation.

## Version 1

1. **Guided image generation.** Users describe an image in everyday language or start from an example. When a missing detail would change the result, the fal Agent asks short questions with clickable choices and a text option when available. The answers continue the same request. Model routing defaults to FLUX Schnell for everyday requests and can choose GPT Image 2 for precise lettering or Nano Banana 2 for a detailed composition.
2. **Preview, download, and edit in the same chat.** Click an image for a larger preview or download it to your device. **Edit image** attaches the exact result you selected to the next message, including an earlier version. Describe the change in plain language and keep both versions in the thread.
3. **Editable posters and generation feedback.** **Create an editable poster** uses generated artwork with text applied in the browser. Users can change the wording and export a PNG without generating again. The chat shows progress as generation runs, then displays the result or a plain-language error with **Retry** for temporary failures.
4. **fal Agent SDK Skills and Activity.** The local-business skill gives the agent guidance for requests such as shop posters and product visuals. The expandable **Activity** section turns tool events into readable updates, such as **Creating your image** or **Editing your image**, when fal provides them.

## Version 2

1. **Photo uploads.** Let users attach their own photo, artwork, or product shot and describe what to keep or change. This lets them work from an existing asset when its real details matter.
2. **Saved conversations and refresh recovery.** Save chats and their results so users can reopen a project later. Reconnect to an in-progress generation after a refresh so users can recover a result without starting another paid request.
3. **Short video generation.** Add a flow for creating a clip from a written idea or an existing image. Users could turn a design they already like into motion from the same conversation.
4. **More fal Agent SDK capabilities.** Build on Skills and Activity as uploads and video come online. Use the SDK to coordinate workflows with multiple steps so users can follow the work and make decisions within the same chat.

## Design focus

Café, bakery, and small-shop owners were the first audience I designed for. Someone asking for an image for their bakery might need a window poster, an Instagram post, or a product photo. That use case shaped the guided flow. Forma asks for the missing detail when it would change the result and carries the same approach into personal, creative, and professional requests.

## Reviewer access

Open the public homepage and select **Get started**, **Open studio**, or an example. Sign in as `reviewer` with the password provided privately in the submission email. The studio opens with your selected example, if any. Each new visit or refresh requires a fresh sign-in. An open chat can run for up to 12 hours. Use the sign-out icon on the homepage to end the session.

For deployment, set `REVIEW_PASSWORD` in the hosting environment before building. Use a unique random password of at least 20 characters. Share it privately and rotate it after review. Changing the password invalidates existing sessions. Keep the fal key private.

## Run locally

Use Node.js 20.9 or later and npm. From the repository root, install the locked dependencies.

```bash
npm ci
```

For live image generation, create `.env.local` in the repository root. Use your fal **AGENT** preset key for `FAL_KEY`.

```dotenv
AGENT_PROVIDER=fal
REVIEW_PASSWORD=
FAL_KEY=your_fal_agent_preset_key
FAL_DEFAULT_IMAGE_MODEL=fal-ai/flux/schnell
```

| Variable | Purpose |
| --- | --- |
| `AGENT_PROVIDER` | Set to `fal` for live generation. Defaults to `mock`, which returns local sample images without credentials. |
| `FAL_KEY` | Required in live mode. The server uses it to call the fal Agent SDK. |
| `REVIEW_PASSWORD` | Required in live mode. Set a random password of at least 20 characters. In mock mode, omit this variable to run without a login. |
| `FAL_DEFAULT_IMAGE_MODEL` | Optional. Defaults to `fal-ai/flux/schnell`. |
| `FAL_BUSINESS_SKILL_ENABLED` | Optional. Defaults to `true`. Set to `false` to run live generation without the local-business skill. |

Run `npm run setup:fal-skill` once per fal account before using the enabled skill. The command uses the configured `FAL_KEY` to install it.

```bash
npm run dev
```

Open [Forma locally](http://localhost:3000). For the offline provider, omit `.env.local` or set `AGENT_PROVIDER=mock`. Restart the server after changing environment variables. Live generations use the credits associated with your fal key.

## Using Forma

1. Select **Get started** and describe an image. Try “Make a tall phone wallpaper with sand dunes at sunset” for a specific brief. For “Turn my survey results into a chart”, the live agent should ask for the missing data before drawing anything. Ask for a blank template if you plan to add the content yourself.
2. Once the image appears, open the preview or select **Download**. Select **Edit image** on any generated result and describe what to change. Forma keeps the original and the new version in the thread.
3. Use **Create an editable poster** when you want to control the wording yourself. Update the text in the result and download a PNG.

The chat lives in memory. Refreshing the page or starting a new chat clears the thread. **Video** is marked unavailable in the composer for V1.

## Implementation

- Next.js App Router, TypeScript, Tailwind CSS, and shadcn/ui components power the web app.
- The browser sends a request to [`/api/chat`](app/api/chat/route.ts). The server keeps the fal key private and streams full snapshots over server-sent events. The [chat UI](components/chat-studio.tsx) replaces the matching reply as each snapshot arrives.
- Both providers implement the same [`AgentProvider` contract](lib/agent/types.ts). The [fal adapter](lib/agent/fal.ts) resumes clarification in the same conversation, turns tool events into readable activity, and passes the selected image artifact to Nano Banana Edit.
- Before model selection, the live agent checks whether it has enough information to produce a usable result, including for edits and editable poster artwork. The agent decides from the conversation whether to ask up to three questions. Forma shows them one at a time and sends the answers together. This uses the existing agent call. Mock mode returns samples without interpreting the brief.
- [Model routing](lib/agent/image-routing.ts) defaults to FLUX Schnell. The agent can choose GPT Image 2 at low quality for precise text or layout, or Nano Banana 2 at 1K for a more involved composition. I designed routing to keep everyday requests inexpensive and spend more only when a stronger model can improve the user’s result. Editable poster backgrounds use the default model because Forma places the lettering separately.

