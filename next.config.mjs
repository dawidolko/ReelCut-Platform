/* output: Static export: editing and rendering happen in the browser, so there is nothing to run on the server
   side. Everything goes to GitHub Pages.
   unoptimized: The next/image optimizer does not work with `output: 'export'`. */
/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'export',
  trailingSlash: true,
  experimental: { globalNotFound: true },
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
