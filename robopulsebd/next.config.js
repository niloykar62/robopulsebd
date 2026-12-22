/** @type {import('next').NextConfig} */
module.exports = {
  reactStrictMode: true,
  images: { remotePatterns: [{ protocol: "https", hostname: "firebasestorage.googleapis.com" }, { protocol: "https", hostname: "lh3.googleusercontent.com" }] },
};
