# Resource requirements and routes
Bonfire and Flame CUD is intended for signed-in Pyros.
View and index rotues are public.
Editing a Pyro, Bonfire, or Flame requires ownership.

## Routes
| Resource | Method | Route                                     | Purpose                     | Status  |
| -------- | ------ | ----------------------------------------- | --------------------------- | ------- |
| General  | `GET`  | `/`                                       | Home                        | Current |
| Pyro     | `GET`  | `/sign-up`                                | Sign-up page                | Current |
| Pyro     | `POST` | `/sign-up`                                | Create Pyro                 | Current |
| Pyro     | `GET`  | `/sign-in`                                | Sign-in page                | Current |
| Pyro     | `POST` | `/sign-in`                                | Sign in                     | Current |
| Pyro     | `POST` | `/sign-out`                               | Sign out                    | Current |
| Pyro     | `GET`  | `/pyros`                                  | Pyro index                  | Current |
| Pyro     | `GET`  | `/pyros/new`                              | Redirect                    | Planned |
| Pyro     | `GET`  | `/pyros/:id`                              | View Pyro                   | Current |
| Pyro     | `GET`  | `/pyros/:id/edit`                         | Edit page                   | Current |
| Pyro     | `POST` | `/pyros/:id/edit`                         | Update Pyro                 | Current |
| Pyro     | `POST` | `/pyros/:id/delete`                       | Delete Pyro (owner only)    | Current |
| Bonfire  | `GET`  | `/bonfires`                               | Bonfire index               | Current |
| Bonfire  | `GET`  | `/bonfires/new`                           | New Bonfire page            | Current |
| Bonfire  | `POST` | `/bonfires/new`                           | Create Bonfire              | Current |
| Bonfire  | `GET`  | `/bonfires/:id`                           | View Bonfire and its Flames | Current |
| Bonfire  | `GET`  | `/bonfires/:id/edit`                      | Edit page                   | Current |
| Bonfire  | `POST` | `/bonfires/:id/edit`                      | Update Bonfire              | Current |
| Bonfire  | `POST` | `/bonfires/:id/delete`                    | Delete Bonfire              | Planned |
| Flame    | `GET`  | `/flames`                                 | Universal Flame index       | Current |
| Flame    | `GET`  | `/flames/new`                             | New Flame page              | Current |
| Flame    | `POST` | `/flames/new`                             | Create Flame                | Current |
| Flame    | `GET`  | `/flames/:id`                             | View Flame and its Embers   | Planned |
| Flame    | `GET`  | `/flames/:id/edit`                        | Edit page                   | Current |
| Flame    | `POST` | `/flames/:id/edit`                        | Update Flame                | Current |
| Flame    | `POST` | `/flames/:id/delete`                      | Delete Flame                | Planned |
| Flame    | `POST` | `/flames/:flameId/jeers`                  | Jeer a Flame                | Current |
| Ember    | `POST` | `/flames/:flameId/embers`                 | Create Ember                | Current |
| Ember    | `POST` | `/flames/:flameId/embers/:emberId/create` | Reply to Ember              | Current |
| Ember    | `POST` | `/flames/:flameId/embers/:emberId/edit`   | Update Ember                | Planned |
| Ember    | `POST` | `/flames/:flameId/embers/:emberId/delete` | Delete Ember                | Planned |
| Ember    | `POST` | `/flames/:flameId/embers/:emberId/jeers`  | Jeer an Ember               | Current |

Each Flame belongs to one Bonfire.
Each Ember belongs to one Flame, and may also have another parent Ember.
Each Ember has exactly one parent Flame and zero or one parent Ember (for replies).
Pyros exist somewhat independently compared to the other resources, but each bonfire, flame, and ember have an author Pyro.

## GET routes
| Resource | Route                | Access     |
| -------- | -------------------- | ---------- |
| General  | `/`                  | Public     |
| Pyro     | `/sign-up`           | Signed out |
| Pyro     | `/sign-in`           | Signed out |
| Pyro     | `/sign-out`          | Signed in  |
| Pyro     | `/pyros`             | Public     |
| Pyro     | `/pyros/new`         | Redirect   |
| Pyro     | `/pyros/:id`         | Public     |
| Pyro     | `/pyros/:id/edit`    | Owner      |
| Bonfire  | `/bonfires`          | Public     |
| Bonfire  | `/bonfires/new`      | Signed in  |
| Bonfire  | `/bonfires/:id`      | Public     |
| Bonfire  | `/bonfires/:id/edit` | Owner      |
| Flame    | `/flames`            | Public     |
| Flame    | `/flames/new`        | Signed in  |
| Flame    | `/flames/:id`        | Public     |
| Flame    | `/flames/:id/edit`   | Owner      |
