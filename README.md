# Lingo AI — Quora Edition v0.2.0

Android 8+ experimental Quora reader with per-post AI translation and local Sign in with ChatGPT (Token Sharing). Adapted from [Lingo AI Android](https://github.com/natso500/Lingo-AI-Android). No API key, relay service, external server or running Termux required for translation. The Android app opens the system browser for OAuth authorization, receives the redirect on a temporary loopback listener, validates identity and granted scope, and stores its credentials encrypted with Android Keystore. Translation itself uses OpenAI online, not offline inference. Eligible accounts only; plan limits apply. No paid API fallback.

## Usage | طريقة الاستخدام
1. افتح الإعدادات ثم Continue with ChatGPT وأكمل التفويض في متصفح الهاتف.
2. عد إلى التطبيق واختر النموذج من النماذج التي أتاحها حسابك. اختر اللغة والأسلوب والتعليمات وطريقة العرض واحفظها.
3. افتح Quora واضغط ترجمة AI أسفل المنشور. إذا لم يظهر الزر، حدد النص واضغط ترجمة المحدد.
4. فصل الحساب يمسح الجلسة محليًا فقط؛ لإلغاء التفويض أيضًا راجع إعدادات حساب ChatGPT.

Selected text is sent directly to OpenAI. Quora markup and WebView login may change; live site interaction and OAuth were not verified. Never commit credentials or debug logs with personal data.

## Termux / GitHub
```sh
bash setup.sh
gh auth login --web --git-protocol https
gh auth refresh -h github.com -s workflow
bash publish.sh
bash debug.sh
```
`publish.sh` creates a private repository if no origin exists; `push.sh` pushes later changes. GitHub Actions builds on push or manual dispatch; `debug.sh` dispatches and downloads the APK on success. Local build requires JDK 17, Gradle 8.9, SDK 35 and compatible build tools: `gradle assembleDebug`. Termux is for development, not runtime.

## Checks
`bash tests/check.sh` checks shell and injected JavaScript syntax and runs standalone Java translation-profile tests. GitHub Actions additionally runs Gradle assembly, lint and unit test tasks. Local environment lacks Android SDK and Gradle; no APK claimed built.

Official integration reference: https://developers.openai.com/siwc/token-sharing-open-source
