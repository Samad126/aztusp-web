# deploy/

- `docker/` is the nginx configuration that goes **inside the container** (`nginx.conf` and `security-headers.conf`, copied by the Dockerfile). It serves
  the built files and sets the security headers.
- `nginx/` is the configuration for the **host's** reverse proxy in front of the container (TLS, the Cloudflare client address). It is copied to the server
  by hand; the deploy does not install it.
