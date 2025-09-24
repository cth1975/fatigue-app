FROM node:20-alpine

WORKDIR /app

# Toolchain setup will be added once the frontend dependencies are defined.
CMD ["npm", "run", "dev", "--", "--host"]
