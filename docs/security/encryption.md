---
title: Encryption
description: Encrypt values with Crypt v2, generate encrypted model fields, and keep existing data readable during a key rotation.
---

# Encryption

Use [Crypt v2](/crypt) for values your App needs to recover, such as a delivery instruction or a notification provider's API token. Use [Auth](/security/auth) for passwords.

The examples use Go 1.27 and `goforj.dev/crypt/v2`. Check your Project's version with `go list -m goforj.dev/crypt/v2`. If the module is absent, run `go get goforj.dev/crypt/v2@v2.0.0` in the App module. If your App still imports v1, see [Upgrade to Crypt v2](/getting-started/upgrading#upgrade-to-crypt-v2).

## Encrypt a value

GoForj generates an [`APP_KEY`](/reference/env-vars) for local development. The package functions read it from the running App's environment. Store the entire string returned by `Encrypt` in a column large enough for the ciphertext.

<!-- go-example: illustrative-fragment -->
```go
token, err := crypt.Encrypt(map[string]string{"channel": "email"})
if err != nil {
    return err
}

settings, err := crypt.Decrypt[map[string]string](token)
if err != nil {
    return err
}
fmt.Println(settings["channel"])
// email
```

Use `crypt.Decrypt[string]` for text and `crypt.Decrypt[[]byte]` for binary data. Crypt encodes structs and maps as JSON. Choose the type that matches the original value when you read it. Return decryption errors to the caller before using the result.

## Encrypt a model field

Suppose the default database has an `invoices` table with a `delivery_note` text column. From the Project root, run the [model generator](/reference/make-commands#make-model).

```bash
forj make:model invoices --package billing --encrypt delivery_note
go mod tidy
```

Open `internal/billing/invoice.go`. The generated GORM `BeforeSave` hook encrypts the field in place. Loading a fresh record through GORM runs `AfterFind` and restores the text. Raw SQL bypasses these hooks. Avoid encrypting the same field again in your service.

The generator supports fields mapped to `string` or `null.String`. It skips empty non-nullable strings and null values. If a column already contains plaintext, migrate those rows before enabling the read hook. The command only changes Go code.

When you regenerate a model, repeat all its `--encrypt` and `--compress` selections. Review any edits to `BeforeSave` and `AfterFind` first because the generator replaces these methods. For fields with both flags, the hook compresses the text before encryption and decrypts it as bytes before decompression.

## Rotate the application key

Keep the same active key on every instance that reads or writes the same data. Store keys in your deployment's secret manager. A framework upgrade alone does not require a new key.

1. Generate a new key with `crypt.GenerateKey()`. Before switching writers, add that key to the comma-separated `APP_PREVIOUS_KEYS` on every reader and keep the current `APP_KEY` active.
2. Once every reader accepts both keys, promote the new key to `APP_KEY` and keep the old key in `APP_PREVIOUS_KEYS`. Preserve any other keys still needed for reads.
3. Verify that old and new records decrypt. Rewrite older records under the new key before removing the old key. Account for backups and queued work that may still require it.

Cache-backed maintenance derives its namespace from `APP_KEY`, the App name, and `APP_ENV`. Coordinate the switch across replicas and verify maintenance state after rotation. Cache value encryption has its own [`CACHE_ENCRYPTION_KEY`](/reference/env-vars).
