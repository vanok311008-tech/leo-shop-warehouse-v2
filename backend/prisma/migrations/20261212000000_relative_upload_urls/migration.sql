UPDATE `product_images`
SET `url` = SUBSTRING(`url`, LOCATE('/uploads/', `url`))
WHERE `url` REGEXP '^https?://(localhost|127[.]0[.]0[.]1)(:[0-9]+)?/uploads/';
