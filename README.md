# Lingo AI — Quora Edition v0.12.0

Android 8+ experimental Quora reader with per-post AI translation and local Sign in with ChatGPT (Token Sharing). Adapted from [Lingo AI Android](https://github.com/natso500/Lingo-AI-Android). No API key, relay service, external server or running Termux required for translation. The Android app opens the system browser for OAuth authorization, receives the redirect on a temporary loopback listener, validates identity and granted scope, and stores its credentials encrypted with Android Keystore. Translation itself uses OpenAI online, not offline inference. Eligible accounts only; plan limits apply. No paid API fallback.

## Usage | طريقة الاستخدام
1. افتح الإعدادات ثم متابعة باستخدام ChatGPT وأكمل التفويض في متصفح الهاتف.
2. عد إلى التطبيق واختر النموذج من النماذج التي أتاحها حسابك. اختر اللغة والأسلوب والتعليمات وطريقة العرض واحفظها.
3. افتح Quora واضغط ترجمة AI أسفل المنشور. ستظهر الترجمة مباشرة تحت كل فقرة دون نافذة تأكيد افتراضيًا. إذا لم يظهر الزر، حدد النص واضغط ترجمة المحدد.
4. فصل الحساب يمسح الجلسة محليًا فقط؛ لإلغاء التفويض أيضًا راجع إعدادات حساب ChatGPT.

Pressing Translate sends selected post blocks directly to OpenAI; confirmation before each request is optional and off by default. Nothing is sent merely by scrolling. Quora markup and WebView login may change; live site interaction and OAuth were not verified. Never commit credentials or debug logs with personal data.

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

## v0.3.0 — Glass UI and connection recovery
Full-screen RTL settings, layered glass-inspired cards, dark color palette, gradient actions, clearer connection states and in-post translation cards. No hardware blur is required.

If the course app connects but Quora fails, verify that both package IDs have the same Android network and VPN permissions. In Quora settings, turn on the optional Cloudflare encrypted DNS fallback and tap **فحص الاتصال**. System DNS remains first choice; only auth.openai.com and api.openai.com may be resolved through the fallback. The fallback does not change the network route or disable TLS checks. DNS queries may be seen by Cloudflare; account data and translation content are not sent there. The login preflight checks auth HTTPS and API DNS; successful preflight does not establish account authorization. OAuth login and on-device rendering still need live testing.

## v0.4.0 — Inline reading and Glass selectors
- Translate on explicit tap, without repeated confirmation (optional switch in Settings).
- Translate paragraph blocks in bounded JSON batches; validate IDs before rendering. Render plain text directly below each source block, with automatic direction and inherited typography. Images remain in place. Question titles may have a separate button depending on the page markup.
- Full-width glass bottom sheets for language, style, display mode and models.
- Existing OAuth, encrypted session and optional DNS fallback preserved unchanged.
- Quora DOM discovery is heuristic; complex mixed formatting and lists may differ from the source. Test with actual posts and account on Android.

## v0.5.0 — Unified post translation
One compact action per discovered answer card. The title and body share one job (bounded API batches). On explicit tap, expand supported local read-more controls, collect full text, translate, and retain the folded preview where markup permits. The custom more/less control reveals existing translations without sending a second request. If Quora requires navigation or refuses expansion, open the full post manually. No access restriction bypass. Live site behavior requires Android testing.

## v0.6.0 — Complete answer and delayed expansion recovery
- Detect nested, unmarked inline `more` controls including ellipsis and parenthesized labels. Wait for asynchronously loaded answer text to stabilize before sending the translation job.
- Keep a per-post in-memory translation cache. When Quora replaces or appends matching answer text, reuse exact translated blocks and request only new blocks. Hide the answer temporarily while completing delayed translations; on a recovery failure show retry rather than exposing untranslated additions.
- Preserve the custom fold and existing translation when the full answer can be acquired during the initial tap. Content unavailable until actual navigation, access restrictions, or delayed server response cannot be guaranteed to be prefetched. Only the selected post is processed; no access restriction bypass.
- Browser fixture tests: `python tests/reader.browser.py` (requires Playwright and Chromium at `/usr/bin/chromium`). Fixtures exercise nested controls, delayed multi-stage content, replacement, caching and retry; actual Quora mobile DOM still requires live testing.

## v0.7.0 — Media preservation and lighter reader
- Do not mask the answer container during translation. Mask only newly discovered text-only blocks, never media or the original visible preview. Unmask on errors and offer retry; a failed request must not leave the page blank.
- Preserve preview media when calculating the folded preview height; if expansion replaces the preview media nodes, leave the answer expanded instead of risking clipping them.
- Filter extension-owned DOM mutations; batch native updates and reconcile affected cards only. Process paragraph candidates bottom-up rather than repeatedly cloning nested subtrees.
- Regression fixtures cover visible images during translation, image preservation after folding, late media, and unrelated feed mutations. Mixed text/media containers may not be translated if their text cannot be isolated safely. Live Quora WebView behavior and Android build still require testing.
- Local ChatGPT authorization and translation backend unchanged.

## v0.8.0 — Non-blocking translation progress
- Supersedes the masking behavior in v0.6/v0.7: original text and media remain readable during preparation, translation and retries. Existing inline translations remain while newly loaded text is processed. Only the explicitly selected translation-only mode hides eligible source blocks after successful translation.
- Compact animated spinner next to the selected post action, Arabic status text, reduced-motion support, no invented progress percentage. The action is disabled while its request is pending; errors stop the indicator and enable retry.
- Defer custom folding until translation succeeds. If late content cannot be acquired in advance, its source text remains visible until translated rather than blanking the answer.
- Account authorization, network handling and build pipeline unchanged. Real Quora WebView behavior requires device testing.

## v0.9.0 — Translation reveal

New translation blocks fade and reveal from top to bottom in document order, with bounded stagger. Folded paragraphs animate on first expansion; existing translations do not replay when late text arrives. Original content and images are not animated. Reduced-motion preferences disable the effect.

## v0.10.0 — Slower reveal and comment translation

950 ms reveal, 150 ms stagger capped at 900 ms. Independent comment text actions support recognized comment-content markup and dynamically inserted comments. Comment translation keeps the original visible; only selected text is sent. Live Quora selectors require device validation.

## v0.11.0 — Comment discovery recovery

Broader comment row markers and bounded Reply-based discovery for generic mobile markup; delayed scans after comment controls reveal pre-mounted drawers. No automatic translation requests. Synthetic browser fixtures cover generic markup, delayed comments, and hidden drawers. Live site validation is still required.

## v0.12.0 — Arabic mobile comment detection
Recognizes plain div Reply actions, Arabic diacritics and bidi control characters, complete multi-paragraph comment bodies, icon-only drawers and debounced scroll discovery. Long-press Refresh to recheck comments and show local counts only; no text or credentials are collected or transmitted by diagnostics. Browser fixtures model Arabic mobile markup; actual Quora HTML is not available for verification.
