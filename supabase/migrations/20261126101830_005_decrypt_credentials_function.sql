/*
# Add decrypt_credentials function for monitoring orchestrator

## Overview
The monitoring-orchestrator edge function calls `decrypt_credentials` to
retrieve plaintext TLScontact credentials server-side before passing them
to the Cloudflare Worker.

## Security
- SECURITY DEFINER, callable ONLY by service_role (not anon/authenticated).
- Returns decrypted email and password plus account metadata.
- The edge function passes the CREDENTIAL_ENCRYPTION_KEY secret as a
  parameter — the key is never stored in the database.
*/

CREATE OR REPLACE FUNCTION decrypt_credentials(
  p_account_id uuid,
  p_encryption_key text,
  OUT email text,
  OUT password text,
  OUT country_id uuid,
  OUT city_id uuid,
  OUT category_id uuid,
  OUT label text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_enc_email text;
  v_enc_pass text;
BEGIN
  SELECT ca.encrypted_email, ca.encrypted_password, ca.country_id, ca.city_id, ca.category_id, ca.label
  INTO v_enc_email, v_enc_pass, country_id, city_id, category_id, label
  FROM client_accounts ca
  WHERE ca.id = p_account_id;

  IF NOT FOUND THEN
    RETURN;
  END IF;

  email := pgp_sym_decrypt(v_enc_email::bytea, p_encryption_key);
  password := pgp_sym_decrypt(v_enc_pass::bytea, p_encryption_key);
END;
$$;

REVOKE EXECUTE ON FUNCTION decrypt_credentials(uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION decrypt_credentials(uuid, text) TO service_role;
