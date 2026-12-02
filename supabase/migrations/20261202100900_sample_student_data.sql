begin;

insert into public.schools (
    id,
    name,
    slug,
    is_active
)
values (
    '10000000-0000-4000-8000-000000000001',
    'Saxonsea Primary School',
    'saxonsea-primary-school',
    true
)
on conflict (slug) do update
set name = excluded.name,
    is_active = true,
    updated_at = now();

insert into public.school_projects (
    id,
    school_id,
    name,
    school_year,
    status
)
values (
    '20000000-0000-4000-8000-000000000001',
    '10000000-0000-4000-8000-000000000001',
    'Grade R 2027',
    2027,
    'active'
)
on conflict (school_id, name, school_year) do update
set status = 'active',
    updated_at = now();

insert into public.school_classes (
    id,
    project_id,
    name
)
values (
    '30000000-0000-4000-8000-000000000001',
    '20000000-0000-4000-8000-000000000001',
    'Sample Class'
)
on conflict (project_id, name) do update
set updated_at = now();

insert into public.learners (
    id,
    class_id,
    reference_code,
    display_name,
    is_active,
    consent_status,
    consent_recorded_at,
    consent_source
)
values
    ('40000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000001', 'SAMPLE-001', 'Amelia Jacobs', true, 'approved', now(), 'Sample data consent record'),
    ('40000000-0000-4000-8000-000000000002', '30000000-0000-4000-8000-000000000001', 'SAMPLE-002', 'Liam Petersen', true, 'approved', now(), 'Sample data consent record'),
    ('40000000-0000-4000-8000-000000000003', '30000000-0000-4000-8000-000000000001', 'SAMPLE-003', 'Sophia Daniels', true, 'approved', now(), 'Sample data consent record'),
    ('40000000-0000-4000-8000-000000000004', '30000000-0000-4000-8000-000000000001', 'SAMPLE-004', 'Noah Williams', true, 'approved', now(), 'Sample data consent record'),
    ('40000000-0000-4000-8000-000000000005', '30000000-0000-4000-8000-000000000001', 'SAMPLE-005', 'Mia Adams', true, 'approved', now(), 'Sample data consent record'),
    ('40000000-0000-4000-8000-000000000006', '30000000-0000-4000-8000-000000000001', 'SAMPLE-006', 'Ethan Smith', true, 'approved', now(), 'Sample data consent record'),
    ('40000000-0000-4000-8000-000000000007', '30000000-0000-4000-8000-000000000001', 'SAMPLE-007', 'Ava Johnson', true, 'approved', now(), 'Sample data consent record'),
    ('40000000-0000-4000-8000-000000000008', '30000000-0000-4000-8000-000000000001', 'SAMPLE-008', 'Lucas Brown', true, 'approved', now(), 'Sample data consent record'),
    ('40000000-0000-4000-8000-000000000009', '30000000-0000-4000-8000-000000000001', 'SAMPLE-009', 'Zoe Thomas', true, 'approved', now(), 'Sample data consent record'),
    ('40000000-0000-4000-8000-000000000010', '30000000-0000-4000-8000-000000000001', 'SAMPLE-010', 'Jack Miller', true, 'approved', now(), 'Sample data consent record')
on conflict (reference_code) do update
set class_id = excluded.class_id,
    display_name = excluded.display_name,
    is_active = true,
    consent_status = 'approved',
    consent_recorded_at = now(),
    consent_source = 'Sample data consent record',
    updated_at = now();

commit;
