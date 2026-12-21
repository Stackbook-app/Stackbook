# Security

Stackbook runs entirely on the user's device. There is no Stackbook server and no account database, so we do not hold users' financial data.

## Reporting a vulnerability

If you find a security problem, such as a way to read another person's data, to bypass the PIN screen, or to weaken the encryption of the optional GitHub backup, please email **stackbook12@gmail.com** with:

- what you found and how to reproduce it,
- which device, browser and app version (Settings → About) you used.

Please don't open a public issue for security problems. We aim to reply within 7 days.

## How data is protected

- **On the device:** data is stored in the browser's own storage for the app's web address. The optional PIN is a privacy screen, not encryption. Users should protect their device with a passcode.
- **Backup files:** a plain JSON copy that users save wherever they choose (for example iCloud Drive).
- **Optional GitHub backup:** encrypted on the device with AES-256-GCM, using a key derived from the user's passphrase (PBKDF2-SHA256, 310,000 rounds). Only ciphertext is uploaded, to a secret Gist in the user's own GitHub account. The token and passphrase are stored only on the device and are never included in backup files.
- **No third-party code:** no analytics, ads or tracking scripts. The app makes no network requests with user data except the optional GitHub backup.
