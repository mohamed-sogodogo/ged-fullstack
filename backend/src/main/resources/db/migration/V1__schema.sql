create extension if not exists unaccent;

create table users (
    id            bigint generated always as identity primary key,
    uuid          uuid         not null unique,
    email         varchar(254) not null unique check (email = lower(email)),
    password_hash varchar(100) not null,
    first_name    varchar(100) not null,
    last_name     varchar(100) not null,
    role          varchar(10)  not null check (role in ('ADMIN', 'USER')),
    active        boolean      not null default true,
    created_at    timestamptz  not null
);

create table categories (
    id    bigint primary key,
    name  varchar(100) not null unique,
    color varchar(7)   not null
);

-- Le front connaît ces identifiants.
insert into categories (id, name, color) values
    (1, 'Relevé', '#1890ff'),
    (2, 'Assurance', '#52c41a'),
    (3, 'Pièce d''identité', '#faad14'),
    (4, 'Crédit', '#722ed1'),
    (5, 'Facture', '#f5222d'),
    (6, 'Contrat', '#13c2c2');

create table documents (
    id             bigint generated always as identity primary key,
    uuid           uuid          not null unique,
    display_name   varchar(255)  not null,
    original_name  varchar(255)  not null,
    storage_key    varchar(100)  not null unique,
    mime_type      varchar(100)  not null,
    file_size      bigint        not null,
    description    varchar(2000) not null default '',
    category_id    bigint references categories (id),
    uploaded_by_id bigint        not null references users (id),
    created_at     timestamptz   not null,
    updated_at     timestamptz   not null
);

create index documents_created_at_idx on documents (created_at, id);
create index documents_category_idx on documents (category_id);
create index documents_uploaded_by_idx on documents (uploaded_by_id);

create table tags (
    id   bigint generated always as identity primary key,
    name varchar(50) not null unique
);

create table document_tags (
    document_id bigint not null references documents (id) on delete cascade,
    tag_id      bigint not null references tags (id),
    primary key (document_id, tag_id)
);
