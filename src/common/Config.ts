import { ArgumentParser } from "argparse";
import extend from "extend";
import fs from "fs";
import ip from "ip";
import path from "path";
import { readYamlEnvSync } from "yaml-env-defaults";
import { Utils } from "../utils/Utils";

/**
 * Main config
 */
export class Config implements IConfig {
    public server: ServerConfig;
    public logging: LoggingConfig;

    constructor() {
        this.server = new ServerConfig();
        this.logging = new LoggingConfig();
    }

    public static createWithArgument(): Config {
        // Parse the arguments
        const parser = new ArgumentParser();
        parser.add_argument("-c", "--config", {
            default: "config.yaml",
            help: "Path to the config file to use",
        });
        const args = parser.parse_args();

        let configPath = path.resolve(Utils.getInitCWD(), args.config);
        if (!fs.existsSync(configPath)) configPath = path.resolve(Utils.getInitCWD(), "config", "config.yaml");
        if (!fs.existsSync(configPath)) {
            console.error(`Config file '${configPath}' does not exists`);
            process.exit(1);
        }

        const cfg = new Config();
        try {
            cfg.readFromFile(configPath);
        } catch (error: any) {
            console.error(error.message);
            process.exit(1);
        }
        return cfg;
    }

    public readFromFile(config_file: string) {
        const cfg = readYamlEnvSync([path.resolve(Utils.getInitCWD(), config_file)], (key) => {
            return (process.env || {})[key];
        });
        this.server.readFromObject(cfg.server);
        this.logging.readFromObject(cfg.logging);
    }
}

export class ServerConfig implements IServerConfig {
    public address: string;
    public https_port: number;
    public http_port: number;
    public protocol: string;
    public ssl: SSLConfig;

    constructor(address?: string, https_port?: number, http_port?: number, protocol?: string, ssl?: SSLConfig) {
        const conf = extend(true, {}, ServerConfig.defaultValue());
        extend(true, conf, { address, https_port, http_port, protocol, ssl });

        if (!ip.isV4Format(conf.address) && !ip.isV6Format(conf.address)) {
            console.error(`${conf.address}' is not appropriate to use as an IP address.`);
            process.exit(1);
        }

        this.address = conf.address;
        this.https_port = conf.https_port;
        this.http_port = conf.http_port;
        this.protocol = conf.protocol;
        this.ssl = conf.ssl;
    }

    public static defaultValue(): IServerConfig {
        return {
            address: "127.0.0.1",
            https_port: 3300,
            http_port: 8080,
            protocol: "http",
            ssl: {
                cert: "",
                key: "",
            },
        };
    }

    public readFromObject(config: IServerConfig) {
        const conf = extend(true, {}, ServerConfig.defaultValue());
        extend(true, conf, config);

        if (!ip.isV4Format(conf.address) && !ip.isV6Format(conf.address)) {
            console.error(`${conf.address}' is not appropriate to use as an IP address.`);
            process.exit(1);
        }
        this.address = conf.address;
        this.https_port = conf.https_port || 3300;
        this.http_port = conf.http_port || 8080;
        this.protocol = conf.protocol || "http";
        this.ssl = conf.ssl || { cert: "", key: "" };
    }
}

export class LoggingConfig implements ILoggingConfig {
    public level: string;

    constructor() {
        const defaults = LoggingConfig.defaultValue();
        this.level = defaults.level;
    }

    public static defaultValue(): ILoggingConfig {
        return {
            level: "info",
        };
    }

    public readFromObject(config: ILoggingConfig) {
        if (config.level) this.level = config.level;
    }
}

export interface SSLConfig {
    cert: string;
    key: string;
}

export interface IServerConfig {
    address: string;
    https_port: number;
    http_port: number;
    protocol: string;
    ssl: SSLConfig;
}

export interface ILoggingConfig {
    level: string;
}

export interface IConfig {
    server: IServerConfig;
    logging: ILoggingConfig;
}
