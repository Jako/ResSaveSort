After the package is installed, the MODX system setting `ressavesort.sorts` has
to be filled with a JSON encoded array of sort configurations.

## System Settings

ResSaveSort uses the following system settings in the namespace `ressavesort`:

Key | Description | Default
----|-------------|--------
ressavesort.debug | Use the unminified JavaScript and CSS source files in a development installation | No
ressavesort.sorts | JSON encoded array of sort configurations [^1] | []

### Sort Configuration

A container is sorted when one of its direct children is saved in the manager.
Each sort configuration could use the following settings:

Setting | Description | Default
--------|-------------| -------
sortby | Resource field to sort the MODX container by (template variables have to be prefixed by `tv.`) | pagetitle
sortdir | Direction to sort the MODX container by (`asc` or `desc`) | asc
sortcontainer | Comma separated list of IDs of the MODX containers that have to be sorted (`0` for the root of the resource tree) | empty (every container)

If `sortcontainer` is empty, **every** container is sorted, as soon as a
resource in it is saved.

Entries in `sortcontainer` that are not numbers are ignored. A value that
contains only such entries, e.g. `5;7`, sorts nothing.

### Sorting by a Template Variable

Numbers are compared as numbers, other values as text. The default value of the
template variable is used for resources without an own value, if the template
variable is assigned to their template. Resources without a value are sorted
first in ascending order.

[^1]: You can create and edit the JSON in a grid in the system setting edit window (it can't be edited with a double click on the value). A row with all fields empty is not saved.
