# AGENTS.md

Instructions for AI agents using or changing [india-web-index](https://github.com/sunderbharathi/india-web-index). People: start with README.md.

Measures AI-crawler access and AI-readiness of a list of sites.

## Commands

```
npm test
```
```
npm run demo
```
```
node src/cli.js --domains <list.txt> --out results --delay 3000
```
```
node src/indic.js <file>...
```

## Rules

- The demo is offline. A live run fetches real sites: ask first and keep the delay.
- Do not publish results about named organisations without the user's review.
- CRUX_API_KEY comes from the environment; never write it to a file.
- No dependencies. Add a test for any change and run the tests before saying it is done.
- Never commit secrets, real user exports, logs or personal data.
