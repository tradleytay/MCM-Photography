begin;

update public.packages
set is_active = false,
    updated_at = now()
where is_active;

do $$
declare
    offer record;
begin
    for offer in
        select *
        from (values
            (
                'Package 1',
                $desc$1 x A4 picture collage (laminated)
2 small pictures
2 keyrings$desc$,
                15000,
                1
            ),
            (
                'Package 2',
                $desc$1 mug with picture
2 keyrings
1 x A4 picture collage (laminated)
2 small pictures$desc$,
                18000,
                2
            ),
            (
                'Package 3',
                $desc$1 x A4 canvas
2 keyrings
2 small pictures
1 mug$desc$,
                25000,
                3
            ),
            (
                'Package 4',
                $desc$1 x A3 canvas (big)
2 keyrings
2 small pictures
1 mug$desc$,
                30000,
                4
            )
        ) as package_offers(name, description, price_cents, display_order)
    loop
        update public.packages as package
        set description = offer.description,
            price_cents = offer.price_cents,
            display_order = offer.display_order,
            is_active = true,
            updated_at = now()
        where package.id = (
            select existing.id
            from public.packages as existing
            where existing.name = offer.name
            order by existing.created_at, existing.id
            limit 1
        );

        if not found then
            insert into public.packages (
                name,
                description,
                price_cents,
                display_order,
                is_active
            )
            values (
                offer.name,
                offer.description,
                offer.price_cents,
                offer.display_order,
                true
            );
        end if;
    end loop;
end
$$;

commit;
