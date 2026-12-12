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

### Security rollout

Apply the Supabase security migration before deploying this revision. It removes the
legacy anonymous grants and policies and creates the guest credential column, shared
rate limits and moderation audit log. Verify the app uses a server-only Supabase
secret/service-role key, and check the deployed policy list for any extra policies
created outside the repository.

Set a long random `SESSION_SECRET` and rotate `HOST_PIN` to a strong passcode.
Configure both Turnstile environment variables and allow the deployed hostname
in the widget configuration to enable human verification at guest registration
and sign-in. Rebuild the app after setting the public site key. The guest and TV
Walls publicly serve visible posts. Hidden posts stay behind host authentication.

Apply the unique guest names migration as well. If existing names collide
case-insensitively, resolve them with the host before retrying the migration.
Event and Wall are public. Bingo and camera actions prompt for a name.
Selecting “I’ve played before” restores that name’s history on any device.
Anyone who knows a guest’s name can therefore resume their guest identity.
The signed device cookie renews on return, subject to browser storage limits.
