module.exports = {
      apps: [
        {
          name: 'square-api',
          script: './scripts/start.js',
          cwd: __dirname,
          instances: 1,
          exec_mode: 'fork',
          watch: false,
          autorestart: true,
          max_restarts: 10,
          restart_delay: 3000,
          env: {
            NODE_ENV: 'development',
          },
          env_production: {
            NODE_ENV: 'production',
          },
        },
      ],
    };
