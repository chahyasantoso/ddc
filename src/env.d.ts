/// <reference types="@astrojs/cloudflare" />

/** True only in the build of the live site; see `astro.config.mjs`. */
declare const __LIVE_BUILD__: boolean;

declare namespace Cloudflare {
  interface Env {
    ADMIN_PASSWORD?: string;
    STORAGE_PROVIDER?: 'cloudinary' | 'local' | 'r2';
    CLOUDINARY_CLOUD_NAME?: string;
    CLOUDINARY_API_KEY?: string;
    CLOUDINARY_API_SECRET?: string;
    PHOTOS?: R2Bucket;
  }
}

declare namespace App {
  interface Locals {
    runtime: {
      env: Env;
      cf: IncomingRequestCfProperties;
      ctx: {
        waitUntil: (promise: Promise<any>) => void;
        passThroughOnException: () => void;
      };
    };
  }
}
