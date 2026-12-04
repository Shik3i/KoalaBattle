import { defineEnvVars } from '@sveltejs/kit/env';

/**
 * Runtime-injected URLs of the API, WebSocket and render backends.
 *
 * `static: false` keeps the kit 2 behaviour the deployment relies on: the values are
 * read when the server starts, so one image can serve several compose environments.
 */
export const variables = defineEnvVars({
  PUBLIC_API_URL: {
    public: true,
    static: false,
    schema: (value) => value,
    description: 'Base URL of the KoalaBattle backend API'
  },
  PUBLIC_WS_URL: {
    public: true,
    static: false,
    schema: (value) => value,
    description: 'WebSocket base URL of the KoalaBattle backend'
  },
  PUBLIC_RENDER_API_URL: {
    public: true,
    static: false,
    schema: (value) => value,
    description: 'API base URL used behind the /render route'
  }
});
