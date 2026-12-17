/* ==========================================================================
   DEZN portfolio — configuration.
   The public anon key only, exactly like the Red Zone site: what a visitor may
   read, and what a signed-in editor may write, is decided by row-level
   security in the database, never here. There is no service key in this site.
   ========================================================================== */
window.DEZN_CONFIG = {
  supabaseUrl: 'https://cezxlxajztkqvpsagsax.supabase.co',
  supabaseAnonKey: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImNlenhseGFqenRrcXZwc2Fnc2F4Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTczNjgwODAsImV4cCI6MjExMjk0NDA4MH0.IeQtmY0rQNz82aDL0NEn_8KaFF0GQMs432aP5PyvoHs',
  bucket: 'covers',
  prefix: 'portfolio/',
  table: 'portfolio_projects'
};
