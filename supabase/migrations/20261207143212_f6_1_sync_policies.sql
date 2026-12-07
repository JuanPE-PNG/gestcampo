-- F6.1: permitir que el cliente elimine sus propias categorías.
-- Sin esto, una categoría borrada en el teléfono volvería a aparecer al
-- restaurar en otro dispositivo.

drop policy if exists categorias_delete_propia on public.categorias;

create policy categorias_delete_propia on public.categorias
  for delete using (auth.uid() = cuenta_id);

grant delete on public.categorias to authenticated;
