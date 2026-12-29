// Mark the API runtime as production before the server and Better Auth are initialized.
process.env.NODE_ENV = "production";
await import("./index.js");
