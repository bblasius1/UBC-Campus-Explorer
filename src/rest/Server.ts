import express, { Application, Request, Response } from "express";
import { StatusCodes } from "http-status-codes";
import Log from "@ubccpsc310/folder-test/build/Log";
import * as http from "http";
import cors from "cors";
import InsightFacade from "../controller/InsightFacade";
import { IInsightFacade, InsightDatasetKind, InsightError, NotFoundError } from "../controller/IInsightFacade";
import * as fs from "fs-extra";
const successNumber = 200;
const insightErrorNumber = 400;
const notFoundErrorNumber = 404;
const roomPath = "data/rooms/";

export default class Server {
	private readonly port: number;
	private express: Application;
	private server: http.Server | undefined;
	private insightFacade: IInsightFacade = new InsightFacade();

	constructor(port: number) {
		Log.info(`Server::<init>( ${port} )`);
		this.port = port;
		this.express = express();

		this.registerMiddleware();
		this.registerRoutes();

		// NOTE: you can serve static frontend files in from your express server
		// by uncommenting the line below. This makes files in ./frontend/public
		// accessible at http://localhost:<port>/s
		this.express.use(express.static("./frontend/build"));
	}

	/**
	 * Starts the server. Returns a promise that resolves if success. Promises are used
	 * here because starting the server takes some time and we want to know when it
	 * is done (and if it worked).
	 *
	 * @returns {Promise<void>}
	 */
	public async start(): Promise<void> {
		const fileExists = await fs.pathExists(roomPath);
		if (!fileExists) {
			await fs
				.ensureDir("data")
				.then(async () => {
					await this.insightFacade.addDataset(
						"rooms",
						await this.getContentFromArchives("campus.zip"),
						InsightDatasetKind.Rooms
					);
				})
				.catch((error) => {
					console.log(error);
					throw new InsightError("Dataset cannot be instantiated");
				});
		}

		return new Promise((resolve, reject) => {
			Log.info("Server::start() - start");
			if (this.server !== undefined) {
				Log.error("Server::start() - server already listening");
				reject();
			} else {
				this.server = this.express
					.listen(this.port, async () => {
						// this.insightFacade.addDataset("rooms", await this.getContentFromArchives("campus.zip"), InsightDatasetKind.Rooms);
						Log.info(`Server::start() - server listening on port: ${this.port}`);
						resolve();
					})
					.on("error", (err: Error) => {
						// catches errors in server start
						Log.error(`Server::start() - server ERROR: ${err.message}`);
						reject(err);
					});
			}
		});
	}
	private async getContentFromArchives(name: string): Promise<string> {
		const buffer = await fs.readFile("test/resources/archives/" + name);
		return buffer.toString("base64");
	}

	/**
	 * Stops the server. Again returns a promise so we know when the connections have
	 * actually been fully closed and the port has been released.
	 *
	 * @returns {Promise<void>}
	 */
	public async stop(): Promise<void> {
		await this.insightFacade.removeDataset("rooms");
		Log.info("Server::stop()");
		return new Promise((resolve, reject) => {
			if (this.server === undefined) {
				Log.error("Server::stop() - ERROR: server not started");
				reject();
			} else {
				this.server.close(() => {
					Log.info("Server::stop() - server closed");
					resolve();
				});
			}
		});
	}

	// Registers middleware to parse request before passing them to request handlers
	private registerMiddleware(): void {
		// JSON parser must be place before raw parser because of wildcard matching done by raw parser below
		this.express.use(express.json());
		this.express.use(express.raw({ type: "application/*", limit: "10mb" }));

		// enable cors in request headers to allow cross-origin HTTP requests
		this.express.use(cors());
	}

	// Registers all request handlers to routes
	private registerRoutes(): void {
		// This is an example endpoint this you can invoke by accessing this URL in your browser:
		// http://localhost:4321/echo/hello
		this.express.get("/echo/:msg", Server.echo);

		// refactor
		this.express.put("/dataset/:id/:kind", this.addDatasetServer.bind(this));
		this.express.delete("/dataset/:id", this.removeDatasetServer.bind(this));
		this.express.post("/query", this.performQueryServer.bind(this));
		this.express.get("/datasets", this.listDatasetServer.bind(this));
	}

	private async addDatasetServer(req: express.Request, res: express.Response): Promise<void> {
		try {
			this.insightFacade = new InsightFacade();
			const { id, kind } = req.params;
			const base64Dataset = req.body.toString("base64");
			const resultPut = await this.insightFacade.addDataset(id, base64Dataset, kind as InsightDatasetKind);
			res.status(successNumber).send({ result: resultPut });
		} catch (err: any) {
			res.status(insightErrorNumber).send({ error: err.message });
		}
	}

	private async removeDatasetServer(req: express.Request, res: express.Response): Promise<void> {
		try {
			this.insightFacade = new InsightFacade();
			const id = req.params.id;
			const resultDelete = await this.insightFacade.removeDataset(id);
			res.status(successNumber).send({ result: resultDelete });
		} catch (err: any) {
			if (err instanceof InsightError) {
				res.status(insightErrorNumber).send({ error: err.message });
			} else if (err instanceof NotFoundError) {
				res.status(notFoundErrorNumber).send({ error: err.message });
			}
		}
	}

	private async performQueryServer(req: express.Request, res: express.Response): Promise<void> {
		try {
			this.insightFacade = new InsightFacade();
			const query = req.body;
			const resultPost = await this.insightFacade.performQuery(query);
			res.status(successNumber).send({ result: resultPost });
		} catch (err: any) {
			if (err instanceof InsightError) {
				res.status(insightErrorNumber).send({ error: err.message });
			}
		}
	}

	private async listDatasetServer(_: express.Request, res: express.Response): Promise<void> {
		this.insightFacade = new InsightFacade();
		const resultGet = await this.insightFacade.listDatasets();
		res.status(successNumber).send({ result: resultGet });
	}
	// The next two methods handle the echo service.
	// These are almost certainly not the best place to put these, but are here for your reference.
	// By updating the Server.echo function pointer above, these methods can be easily moved.
	private static echo(req: Request, res: Response): void {
		try {
			Log.info(`Server::echo(..) - params: ${JSON.stringify(req.params)}`);
			const response = Server.performEcho(req.params.msg);
			res.status(StatusCodes.OK).json({ result: response });
		} catch (err) {
			res.status(StatusCodes.BAD_REQUEST).json({ error: err });
		}
	}

	private static performEcho(msg: string): string {
		if (typeof msg !== "undefined" && msg !== null) {
			return `${msg}...${msg}`;
		} else {
			return "Message not provided";
		}
	}
}
