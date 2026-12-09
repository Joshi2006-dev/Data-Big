insert into public.categories(name) values ('Bebidas'),('Snacks'),('Panadería'),('Abarrotes');

insert into public.products(sku, name, category_id, price, stock, image_path)
select v.sku, v.name, c.id, v.price, v.stock, v.img
from (values
  ('BEB-001','Cola 500ml','Bebidas',1.25,120,'bebidas/cola.svg'),
  ('BEB-002','Agua mineral 600ml','Bebidas',0.80,200,'bebidas/agua.svg'),
  ('BEB-003','Jugo de naranja','Bebidas',1.60,90,'bebidas/jugo.svg'),
  ('BEB-004','Café frío','Bebidas',2.20,70,'bebidas/cafe.svg'),
  ('SNK-001','Papas fritas','Snacks',1.10,150,'snacks/papas.svg'),
  ('SNK-002','Galletas de chocolate','Snacks',1.45,130,'snacks/galletas.svg'),
  ('SNK-003','Barra de granola','Snacks',0.95,110,'snacks/granola.svg'),
  ('SNK-004','Maní salado','Snacks',0.75,140,'snacks/mani.svg'),
  ('PAN-001','Pan de sal (6u)','Panadería',1.50,60,'panaderia/pan.svg'),
  ('PAN-002','Croissant','Panadería',1.30,45,'panaderia/croissant.svg'),
  ('PAN-003','Donut glaseada','Panadería',1.00,50,'panaderia/donut.svg'),
  ('PAN-004','Pastel de queso','Panadería',2.80,25,'panaderia/pastel.svg'),
  ('ABA-001','Arroz 1kg','Abarrotes',1.35,100,'abarrotes/arroz.svg'),
  ('ABA-002','Huevos (docena)','Abarrotes',3.20,80,'abarrotes/huevos.svg'),
  ('ABA-003','Leche entera 1L','Abarrotes',1.15,160,'abarrotes/leche.svg'),
  ('ABA-004','Aceite 1L','Abarrotes',3.90,60,'abarrotes/aceite.svg')
) as v(sku,name,cat,price,stock,img)
join public.categories c on c.name = v.cat;
