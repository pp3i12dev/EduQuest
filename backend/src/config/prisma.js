
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

import * as prismaModule from '@prisma/client';
import { PrismaNeon } from '@prisma/adapter-neon';
import { neonConfig } from '@neondatabase/serverless';
import ws from 'ws';

const PrismaClient =
    prismaModule.PrismaClient ??
    prismaModule.default?.PrismaClient;

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({
    path: path.resolve(__dirname, '../../.env')
});

neonConfig.webSocketConstructor = ws;

let prismaInstance = null;

export const getPrisma = () => {
    if (!prismaInstance) {
        const connectionString = process.env.DATABASE_URL;

        if (!connectionString) {
            throw new Error('DATABASE_URL no está definida.');
        }

        if (typeof PrismaClient !== 'function') {
            throw new Error('Prisma Client no está disponible.');
        }

        const adapter = new PrismaNeon({
            connectionString
        });

        prismaInstance = new PrismaClient({
            adapter
        });
    }

    return prismaInstance;
};
