# Launch handoff: owner actions and verification

## Verified from repository source
- Cloudflare Worker deployment configured in wrangler.jsonc; domain speech-mentor-ai.com.
- /api/coach uses Claude if configured, otherwise a local fallback. Text transcript is NOT an acoustic pronunciation assessment.
- /api/tts uses GEMINI_API_KEY or the browser voice fallback.
- /api/checkout uses Paddle **sandbox only**, requires authentication and BILLING_SANDBOX_ENABLED=true.
- Authentication configuration supports Firebase or Supabase, but deployment secrets are not verified.
- Accent WER tool is in this branch; it needs real ASR hypotheses before any accuracy claim.

## Owner steps (do not paste credentials into GitHub or chat)
1. Cloudflare Dashboard > Workers & Pages > speech-mentor-ai > Settings: check worker domain, deployment, and secret names. Record configured/missing, never secret values.
2. Choose the active auth provider. Verify Firebase/Supabase project, domain allowlist, sign-up, sign-in, sign-out, and account isolation with TWO test accounts.
3. Set GEMINI_API_KEY and/or ANTHROPIC_API_KEY in Cloudflare Worker secrets, only if wanted and spending limits are configured. Check exact expected secret names in lib/claude.js.
4. Paddle dashboard: finish seller verification, product/price, webhook, and production credentials. Existing code is sandbox-only; **do not switch to live billing until production checkout, signature-verified webhook, entitlement, and refund flows are implemented and tested**.
5. On a local machine with Node installed: git clone https://github.com/ukdscheon-coder/speech-mentor-ai.git ; cd speech-mentor-ai ; npm ci ; npm run check ; node --test tools/accent-eval.test.mjs (after checking out this PR branch).
6. Test on iPhone: sample -> record -> transcript -> coaching -> retry; sign-in/out; history per account; microphone denial; offline/error paths. Save results without uploading private audio.
7. For accent accuracy, gather consented, license-reviewed real audio with reference transcripts; run the SAME ASR model on all groups and populate {locale,accentGroup,reference,hypothesis} JSON rows. Run node tools/accent-eval.mjs <path-to-json>. Report clip counts and WER per group. Do not label synthetic test fixtures as measured performance.

## Release gates
- [ ] Test command passes
- [ ] Two-user isolation verified
- [ ] Real recording + coaching verified on iPhone
- [ ] Billing entitlement and webhook verified
- [ ] Privacy policy, data retention and deletion flow verified
- [ ] Production deployment and smoke test confirmed

Until these are checked, do not claim launch-ready.
