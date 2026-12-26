import EmbeddedPostgres from 'embedded-postgres';

const pg = new EmbeddedPostgres({
  databaseDir: '/tmp/forge/.pgdata',
  user: 'forge',
  password: 'forge',
  port: 5433,
  persistent: true,
});

if (process.argv.includes('--init')) {
  await pg.initialise();
  await pg.start();
  await pg.createDatabase('forge');
  console.log('initialised');
} else {
  await pg.start();
  console.log('started');
}
