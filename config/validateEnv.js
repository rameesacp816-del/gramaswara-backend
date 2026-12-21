const MIN_JWT_SECRET_LENGTH = 32;

// Checks the environment before the server starts. `errors` stop startup;
// `warnings` are printed and the server carries on.
function validateEnv(env = process.env) {
  const errors = [];
  const warnings = [];
  const present = (name) => typeof env[name] === "string" && env[name].trim() !== "";
  const production = env.NODE_ENV === "production";

  if (!present("JWT_SECRET")) {
    errors.push("JWT_SECRET is not set. It signs every login session, so the server will not start without it.");
  } else if (env.JWT_SECRET.trim().length < MIN_JWT_SECRET_LENGTH) {
    errors.push(
      `JWT_SECRET is too short (${env.JWT_SECRET.trim().length} characters). Use at least ${MIN_JWT_SECRET_LENGTH} random characters, for example: node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`
    );
  }

  if (production) {
    if (!present("CLIENT_ORIGIN")) {
      errors.push("CLIENT_ORIGIN must be set in production: it is the only website allowed to call this API and it is used in password reset links.");
    }
  } else {
    warnings.push(
      "NODE_ENV is not 'production': session cookies are not marked Secure and any localhost origin is allowed. Set NODE_ENV=production when deploying."
    );
  }

  const hasMailLogin =
    (present("SMTP_USER") || present("EMAIL_USER") || present("FROM_EMAIL")) &&
    (present("SMTP_PASS") || present("EMAIL_PASSWORD"));
  if (!hasMailLogin) {
    warnings.push("No email credentials are set, so citizen registration and password reset emails cannot be sent.");
  }

  return { errors, warnings };
}

module.exports = { MIN_JWT_SECRET_LENGTH, validateEnv };
