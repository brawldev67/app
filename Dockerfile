FROM node:22-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production
COPY . .
EXPOSE 8080
CMD ["npm", "start"]
