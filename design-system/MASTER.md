# Lingo AI Quora • Glass UI
- Background: deep navy / indigo / teal gradient; cards: layered translucent surfaces and one-pixel borders.
- Text: #F2F1FF primary, #B9BBD1 secondary, #82EAD4 status, #A69AFF accent.
- Primary actions: lavender-to-mint gradient with dark text, minimum 48dp target.
- Settings: full-screen RTL, grouped account, model, network, translation, privacy; fixed save action and scrollable content.
- Errors: plain Arabic, actionable, no token or credential output.
- Network fallback is explicit opt-in; connection and model state update separately.
- Glass-inspired visual effects, not true background blur. Verify contrast and layout on physical Android devices.

- Selectors: glass bottom sheet, scrollable rows, active choice highlighted with a check mark, full-width 52dp touch targets.
- Reader: transparent inline text below each original paragraph, inherited font, auto direction, no enclosing translation card. Errors stay beside the translation button.
- Translation is user-initiated; optional confirmation setting defaults off.

- One small translation action per answer card, 44px touch target. Title and body in a single job; expanded content is revealed by the local more/less control when possible.
- Pending translation: preserve original text and images; one compact rotating indicator inside the existing action, status adjacent to it, and no blocking overlay. Respect reduced-motion preferences. Stop animation on success or error; only hide originals after success when translation-only mode is explicitly selected.

- New translation text: top-to-bottom clip reveal + opacity, 950 ms, 150 ms stagger capped at 900 ms. Animate only new visible translations; respect reduced motion.

- Comments: compact inline translation action with 44px touch target; only the selected comment is sent, original remains readable; translation below the comment.
