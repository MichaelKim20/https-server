import { Config } from "../common/Config";
import { WebService } from "../service/WebService";

import express from "express";

export class DefaultRouter {
    private _web_service: WebService;
    private readonly _config: Config;

    constructor(service: WebService, config: Config) {
        this._web_service = service;
        this._config = config;
    }

    private get app(): express.Application {
        return this._web_service.app;
    }

    private makeResponseData(code: number, data: any, error?: any): any {
        return {
            code,
            data,
            error,
        };
    }

    public registerRoutes() {
        this.app.get("/", [], this.getHealthStatus.bind(this));
    }

    private async getHealthStatus(req: express.Request, res: express.Response) {
        return res.status(200).json("OK");
    }
}
