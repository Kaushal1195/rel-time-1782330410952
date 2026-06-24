# Stage 1: Build the Node.js application
FROM node:20-alpine AS build

WORKDIR /app

# Copy package.json and package-lock.json
COPY package*.json ./

# Install dependencies
RUN npm install

# Copy the rest of the application code
COPY . .

# Stage 2: Run the application
FROM node:20-alpine

WORKDIR /app

# Copy dependencies and application code from the build stage
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app .

# Expose the port the app runs on
EXPOSE 5000

# Command to run the application
# We'll run migrations before starting the server in docker-compose
CMD ["npm", "start"]
