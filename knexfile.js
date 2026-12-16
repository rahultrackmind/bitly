// Update with your config settings.

/**
 * @type { Object.<string, import("knex").Knex.Config> }
 */
module.exports = {

  development: {
    client: 'postgresql',
    connection: {
      host: '127.0.0.1',
      port: 5432,
      user: 'snip',
      password: 'snip',
      database: 'snip'
    },
    migrations: {
      directory: './migrations',
      extension: 'ts'
    }
  },

  staging: {
    client: 'postgresql',
    connection: {
      database: 'snip',
      user:     'snip',
      password: 'snip'
    },
    pool: {
      min: 2,
      max: 10
    },
    migrations: {
      tableName: 'schema_migrations'
    }
  },

  production: {
    client: 'postgresql',
    connection: {
      database: 'snip',
      user:     'snip',
      password: 'snip'
    },
    pool: {
      min: 2,
      max: 10
    },
    migrations: {
      tableName: 'schema_migations'
    }
  }

};
