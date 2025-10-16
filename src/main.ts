import dotenv from "dotenv";
import { Config } from "./common/Config";
import { logger } from "./common/Logger";
import { DefaultServer } from "./DefaultServer";

dotenv.config({ path: "env/.env" });

let server: DefaultServer;

async function main() {
    const config = Config.createWithArgument();

    logger.transports.forEach((tp) => {
        tp.level = config.logging.level;
    });

    logger.info(`protocol: ${config.server.protocol}`);
    logger.info(`address: ${config.server.address}`);
    if (config.server.protocol === "https") {
        logger.info(`https_port: ${config.server.https_port}`);
        logger.info(`http_port (redirect): ${config.server.http_port}`);
    } else {
        logger.info(`http_port: ${config.server.http_port}`);
    }

    server = new DefaultServer(config);
    return server.start().catch((error: any) => {
        const port = config.server.protocol === "https" ? config.server.https_port : config.server.http_port;
        switch (error.code) {
            case "EACCES":
                logger.error(`${port} requires elevated privileges`);
                break;
            case "EADDRINUSE":
                logger.error(`Port ${port} is already in use`);
                break;
            default:
                logger.error(`An error occurred while starting the server: ${error.stack}`);
        }
        process.exit(1);
    });
}

main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});

process.on("SIGINT", () => {
    server.stop().then(() => {
        process.exit(0);
    });
});
