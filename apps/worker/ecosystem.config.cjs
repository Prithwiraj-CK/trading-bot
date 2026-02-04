/**
 * PM2 Ecosystem Configuration for Production Docker Deployment
 *
 * This file configures PM2 to manage the worker process inside a single
 * Docker container. pm2-runtime automatically handles log forwarding to
 * stdout/stderr.
 *
 * The build script uses tsdown which bundles the application into dist/index.js
 *
 * @see https://pm2.keymetrics.io/docs/usage/application-declaration/
 */
module.exports = {
  apps: [
    {
      name: "olympus-worker",
      script: "dist/index.js",
      interpreter: "bun",
      cwd: "/app/apps/worker",
      instances: 1,
      exec_mode: "fork",
      autorestart: true,
      max_restarts: 10,
      restart_delay: 1000,
      exp_backoff_restart_delay: 100,
      max_memory_restart: "900M",
      kill_timeout: 30000,
      wait_ready: false,
      env: {
        NODE_ENV: "production",
      },
      out_file: "/app/apps/worker/logs/worker.log",
      error_file: "/app/apps/worker/logs/worker-error.log",
      merge_logs: true,
      time: false,
    },
  ],
};
