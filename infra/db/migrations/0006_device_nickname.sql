-- A name the person gives the band (master §7.3, the only editable field). NULL is "no name", never ''.
ALTER TABLE devices
  ADD COLUMN nickname text CHECK (nickname = btrim(nickname) AND char_length(nickname) BETWEEN 1 AND 40);
