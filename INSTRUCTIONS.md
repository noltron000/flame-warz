# Resource requirements and routes
Bonfire and Flame CUD is intended for logged-in users.
View and index rotues are public.

## Routes
| Resource | Method | Route                                     | Purpose                     | Status  |
| -------- | ------ | ----------------------------------------- | --------------------------- | ------- |
| General  | `GET`  | `/`                                       | Home                        | Current |
| Pyro     | `GET`  | `/signup`                                 | Sign-up page                | Current |
| Pyro     | `POST` | `/signup`                                 | Create Pyro                 | Current |
| Pyro     | `GET`  | `/login`                                  | Login page                  | Current |
| Pyro     | `POST` | `/login`                                  | Sign in                     | Current |
| Pyro     | `GET`  | `/logout`                                 | Sign out                    | Current |
| Pyro     | `GET`  | `/pyros`                                  | Pyro index                  | Current |
| Pyro     | `GET`  | `/pyros/new`                              | Redirect                    | Planned |
| Pyro     | `GET`  | `/pyros/:id`                              | View Pyro                   | Planned |
| Pyro     | `GET`  | `/pyros/:id/edit`                         | Edit page                   | Planned |
| Pyro     | `POST` | `/pyros/:id/edit`                         | Update Pyro                 | Planned |
| Pyro     | `POST` | `/pyros/:id/delete`                       | Delete Pyro                 | Planned |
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
| Flame    | `GET`  | `/flames/:id/edit`                        | Edit page                   | Planned |
| Flame    | `POST` | `/flames/:id/edit`                        | Update Flame                | Planned |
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
| Resource | Route                 | Access     |
| -------- | --------------------- | ---------- |
| General  | `/`                   | Public     |
| Pyro     | `/signup`             | Signed out |
| Pyro     | `/login`              | Signed out |
| Pyro     | `/logout`             | Signed in  |
| Pyro     | `/pyros`              | Signed in  |
| Pyro     | `/pyros/new`          | Redirect   |
| Pyro     | `/pyros/:id`          | Signed in  |
| Pyro     | `/pyros/:id/edit`     | Signed in  |
| Bonfire  | `/bonfires`           | Public     |
| Bonfire  | `/bonfires/new`       | Signed in  |
| Bonfire  | `/bonfires/:id`       | Public     |
| Bonfire  | `/bonfires/:id/edit`  | Signed in  |
| Flame    | `/flames`             | Public     |
| Flame    | `/flames/new`         | Signed in  |
| Flame    | `/flames/:id`         | Public     |
| Flame    | `/flames/:id/edit`    | Signed in  |
