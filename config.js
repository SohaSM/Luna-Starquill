/* Message database (Supabase). Both values are safe to be public: supabase-setup.sql decides who can read messages.
   Never put the secret or service_role key here. While these are empty, the contact form copies the message instead of sending it. */
window.LUNA_DB = { url: '', key: '' };
