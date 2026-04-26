# HonorAI

HonorAI is an LMS-native tutoring demo that helps students work toward understanding without giving direct answers, while giving professors transparent insight into learning progress.

## Local development

1. Install dependencies:

```powershell
npm.cmd install
```

2. Start the app:

```powershell
npm.cmd run dev
```

3. Open the localhost URL shown in the terminal.

## Environment variables

HonorAI works without an API key by falling back to built-in tutoring logic, but the best demo experience uses OpenAI.

Create a local `.env.local` file from `.env.example` and set:

```env
OPENAI_API_KEY=your_openai_api_key_here
```

## Deploy to GitHub + Vercel

### 1. Push to GitHub

Create a new GitHub repository, then from this project folder run:

```powershell
git init
git add .
git commit -m "Initial HonorAI submission build"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/honorai.git
git push -u origin main
```

If Git is not installed on your machine yet, install Git first and then run those commands.

### 2. Import into Vercel

1. Go to [https://vercel.com](https://vercel.com)
2. Sign in with GitHub
3. Click `Add New...` -> `Project`
4. Select your `honorai` repository
5. Keep the default Next.js settings

### 3. Add the environment variable in Vercel

In the Vercel project settings, add:

- `OPENAI_API_KEY`

If you skip this, the deployed app still works with fallback tutoring behavior, but the live AI responses will be better with the key set.

### 4. Deploy

Click `Deploy`, wait for the build to finish, and Vercel will give you a live shareable URL.

## Submission note

For the contest demo, the main entry point is:

- `/` -> split-screen student/professor product demo

The page also includes the below-the-fold pitch/story section, so the live URL is suitable for both judging and sharing.
