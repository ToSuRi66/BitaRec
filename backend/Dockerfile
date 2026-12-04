FROM node:24-alpine

WORKDIR /app

# Instal·lem dependències en temps de build (arrencada ràpida i offline)
COPY package.json ./
RUN npm install --omit=dev

# Codi del backend
COPY src ./src

EXPOSE 3000

CMD ["npm", "start"]
