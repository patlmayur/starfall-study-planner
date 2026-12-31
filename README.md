This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.

## Live study rooms

Live study rooms currently support one host and one guest using Firebase Firestore for signaling and browser WebRTC for audio/video. Configure authenticated Firestore access for the `studyRooms` documents and their `hostCandidates` and `guestCandidates` subcollections. Room signaling writes must be allowed only for the authenticated host and the guest; do not make these collections publicly writable.

Calls require camera/microphone permission and a secure context (HTTPS, or localhost during development). STUN-only connections may fail when participants are behind restrictive NATs or firewalls. For reliable connections across networks, configure a TURN service with:

- `NEXT_PUBLIC_TURN_URL`
- `NEXT_PUBLIC_TURN_USERNAME`
- `NEXT_PUBLIC_TURN_CREDENTIAL`

These settings are sent to browsers. Use short-lived TURN credentials from a trusted provider rather than exposing a permanent TURN password. A multi-person room requires an SFU/media service; adding more participants to the current peer-to-peer flow is not supported.

## Voice assistant

The floating voice assistant uses browser speech recognition and speech synthesis; recognition availability varies by browser, and the browser may use its own online speech service to process audio. Unmatched recognized text is sent to the configured Gemini/OpenAI provider for command interpretation and is not cached by this app. A recognition network error means the browser speech service could not be reached; check internet, VPN, and firewall access, or try a supported browser. It requires microphone permission and a secure context (HTTPS, or localhost during development). Recognition language can be set to English (India) or English (United States). Say “help” for examples, or open features by name (for example, “open AI Study Architect” or “open Deep Work Timer”). It can activate visible buttons and links, fill visible text fields, select menu options, and scroll. Password fields are never filled by voice, and actions such as delete, reset, submit, or sign out require a spoken confirmation. Spoken replies are off by default and can be enabled in the assistant panel.
