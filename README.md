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

## Continuous integration

GitHub Actions runs lint, unit tests, a production build, and Playwright end-to-end tests on every push and pull request. End-to-end tests use Postgres and the production server (`npm run build` then `npm run start`).

## Uploaded audio (optional)

To enable manual track uploads stored in AWS S3, set:

- `S3_AUDIO_BUCKET`
- `AWS_REGION`
- `AWS_ACCESS_KEY_ID`
- `AWS_SECRET_ACCESS_KEY`
- `S3_AUDIO_PREFIX` (optional, default `sessions/`)

Configure bucket CORS to allow `PUT` from your app origin. See [ADR 0003](docs/adr/0003-uploaded-audio-s3-playback.md).

IAM user policy must allow object keys under `sessions/{sessionId}/tracks/{clipId}.{ext}` (three path segments after the bucket name). A resource of `sessions/*` is **not** enough:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": ["s3:PutObject", "s3:GetObject", "s3:DeleteObject"],
      "Resource": "arn:aws:s3:::YOUR_BUCKET/sessions/*/tracks/*"
    }
  ]
}
```

Replace `YOUR_BUCKET` with your bucket name.

## Google sign-in (optional)

Organizer login and ambassador login share `AUTH_GOOGLE_ID` and `AUTH_GOOGLE_SECRET`. When either key is missing, the ambassador login page hides the Google button.

Add both redirect URIs on the Google OAuth client:

- `{origin}/api/auth/callback/google` for organizers
- `{origin}/api/ambassador/google/callback` for ambassadors

An ambassador Google sign-in finds or creates the ambassador for that verified email and sets only the ambassador session cookie. It does not create an organizer session.

## Push notifications (optional)

Organizers and ambassadors can turn on browser push notifications (organizers on the Ambassadors page, ambassadors on their overview). To enable sending, set:

- `VAPID_PUBLIC_KEY`
- `VAPID_PRIVATE_KEY`
- `VAPID_SUBJECT` (a `mailto:` address or an `https://` URL that push services can contact)

Generate a key pair with:

```bash
npx web-push generate-vapid-keys
```

Keep the private key secret. When any of the three is missing, the app runs normally, hides the notification toggle, and sends no pushes. Browsers allow push only over HTTPS (or `localhost`/`127.0.0.1`); on iPhone the app must be added to the Home Screen first.

You can start editing the page by modifying `app/page.tsx`.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
