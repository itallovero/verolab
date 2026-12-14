-- Evidências em vídeo usam o mesmo bucket privado e as mesmas políticas de publicação.
update storage.buckets
set allowed_mime_types = array_append(allowed_mime_types, 'video/mp4')
where id = 'materials'
  and not ('video/mp4' = any(allowed_mime_types));
