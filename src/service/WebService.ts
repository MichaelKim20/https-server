import express from "express";
import fs from "fs";
import http from "http";
import https from "https";
import { IServerConfig } from "../common/Config";

export class WebService {
    public app: express.Application;
    public server: http.Server | https.Server | null = null;
    private httpRedirectServer: http.Server | null = null;
    private readonly serverConfig: IServerConfig;

    constructor(config: IServerConfig) {
        this.serverConfig = config;
        this.app = express();
    }

    public start(): Promise<void> {
        // Listen on provided port on address.
        return new Promise<void>((resolve, reject) => {
            const port = this.serverConfig.protocol === "https" ? this.serverConfig.https_port : this.serverConfig.http_port;
            this.app.set("port", port);

            // Create HTTP or HTTPS server based on protocol
            if (this.serverConfig.protocol === "https") {
                if (!this.serverConfig.ssl.cert || !this.serverConfig.ssl.key) {
                    reject(new Error("HTTPS protocol requires SSL certificate and key paths"));
                    return;
                }

                if (!fs.existsSync(this.serverConfig.ssl.cert)) {
                    reject(new Error(`SSL certificate file not found: ${this.serverConfig.ssl.cert}`));
                    return;
                }

                if (!fs.existsSync(this.serverConfig.ssl.key)) {
                    reject(new Error(`SSL key file not found: ${this.serverConfig.ssl.key}`));
                    return;
                }

                const options = {
                    cert: fs.readFileSync(this.serverConfig.ssl.cert),
                    key: fs.readFileSync(this.serverConfig.ssl.key),
                };

                this.server = https.createServer(options, this.app);

                // Create HTTP redirect server
                const redirectApp = express();
                redirectApp.use((req, res) => {
                    const host = req.headers.host?.split(":")[0] || this.serverConfig.address;
                    const redirectUrl = `https://${host}:${this.serverConfig.https_port}${req.url}`;
                    res.redirect(301, redirectUrl);
                });

                this.httpRedirectServer = http.createServer(redirectApp);
                
                // Start HTTP redirect server on configured http_port
                this.httpRedirectServer.listen(this.serverConfig.http_port, this.serverConfig.address, () => {
                    console.log(`HTTP redirect server listening on port ${this.serverConfig.http_port}`);
                }).on("error", (err: any) => {
                    if (err.code === "EADDRINUSE") {
                        console.warn(`HTTP redirect port ${this.serverConfig.http_port} is already in use. Skipping HTTP redirect server.`);
                    } else if (err.code === "EACCES") {
                        console.warn(`HTTP redirect port ${this.serverConfig.http_port} requires elevated privileges. Skipping HTTP redirect server.`);
                    } else {
                        console.warn(`Failed to start HTTP redirect server: ${err.message}`);
                    }
                });
            } else {
                // Default to HTTP
                this.server = http.createServer(this.app);
            }

            this.server.on("error", reject);
            this.server.listen(port, this.serverConfig.address, () => {
                resolve();
            });
        });
    }

    public stop(): Promise<void> {
        return new Promise<void>((resolve, reject) => {
            const promises: Promise<void>[] = [];

            if (this.server) {
                promises.push(
                    new Promise<void>((res, rej) => {
                        this.server!.close((err) => {
                            if (err) rej(err);
                            else res();
                        });
                    })
                );
            }

            if (this.httpRedirectServer) {
                promises.push(
                    new Promise<void>((res) => {
                        this.httpRedirectServer!.close(() => {
                            res();
                        });
                    })
                );
            }

            Promise.all(promises)
                .then(() => resolve())
                .catch((err) => reject(err));
        });
    }
}
