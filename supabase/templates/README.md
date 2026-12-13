# Auth email templates (BM + English)

Paste these into Supabase: Authentication > Emails > Templates. Each email shows Bahasa Melayu first, then English.
Set up custom SMTP first (sender name "HijauLab"). Edit the HTML directly if needed, but keep the
{{ .ConfirmationURL }}, {{ .Email }} and {{ .NewEmail }} placeholders: Supabase fills them in.
The logo loads from https://hijaulab.vercel.app/apple-icon (PNG, since Gmail does not show SVG).

| Supabase template | Subject | File |
|---|---|---|
| Confirm sign up | Sahkan e-mel anda / Confirm your email - HijauLab | [confirm-signup.html](confirm-signup.html) |
| Reset password | Tetapkan semula kata laluan / Reset your password - HijauLab | [reset-password.html](reset-password.html) |
| Magic link | Pautan log masuk anda / Your sign-in link - HijauLab | [magic-link.html](magic-link.html) |
| Change email address | Sahkan e-mel baharu / Confirm your new email - HijauLab | [change-email.html](change-email.html) |
