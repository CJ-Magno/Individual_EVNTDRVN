import { Sequelize } from "sequelize";
import { config } from "../config/env.js";

export const sequelize = new Sequelize(config.database.name, config.database.user, config.database.password, {
  host: config.database.host,
  port: config.database.port,
  dialect: "mysql",
  logging: false,
});
