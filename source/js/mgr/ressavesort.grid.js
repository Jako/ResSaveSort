ResSaveSort.grid.Systemsetting = function (config) {
    config = config || {};
    this.ident = 'ressavesort-systemsetting-' + Ext.id();
    this.buttonColumnTpl = new Ext.XTemplate('<tpl for=".">' +
        '<tpl if="action_buttons !== null">' +
        '<ul class="action-buttons">' +
        '<tpl for="action_buttons">' +
        '<li><i class="icon {className} icon-{icon}" title="{text}"></i></li>' +
        '</tpl>' +
        '</ul>' +
        '</tpl>' +
        '</tpl>', {
        compiled: true
    });
    var entries = this.decodeValue(config.value);
    // Keep an invalid value, so that it is not replaced by an empty list
    this.invalidValue = (entries === null) ? config.value : null;
    this.hiddenField = new Ext.form.TextArea({
        name: config.hiddenName || config.name,
        hidden: true
    });
    Ext.applyIf(config, {
        id: this.ident + '-systemsetting-grid',
        cls: 'modx-grid modx-grid-small',
        fields: ['id', 'sortby', 'sortdir', 'sortcontainer', 'rank'],
        autoHeight: true,
        store: new Ext.data.JsonStore({
            fields: ['id', 'sortby', 'sortdir', 'sortcontainer', 'rank'],
            data: entries || []
        }),
        enableDragDrop: true,
        ddGroup: this.ident + '-systemsetting-grid-dd',
        autoExpandColumn: 'value',
        showActionsColumn: false,
        labelStyle: 'position: absolute',
        columns: [{
            header: _('ressavesort.sortby'),
            dataIndex: 'sortby',
            editable: true,
            editor: {
                xtype: 'textfield',
                allowBlank: false
            },
            width: 100
        }, {
            header: _('ressavesort.sortdir'),
            dataIndex: 'sortdir',
            editable: true,
            editor: {
                xtype: 'textfield'
            },
            width: 100
        }, {
            header: _('ressavesort.sortcontainer'),
            dataIndex: 'sortcontainer',
            editable: true,
            editor: {
                xtype: 'textfield'
            },
            width: 100
        }, {
            renderer: {
                fn: this.buttonColumnRenderer,
                scope: this
            },
            menuDisabled: true,
            width: 30,
            fixed: true,
        }, {
            dataIndex: 'rank',
            hidden: true
        }, {
            dataIndex: 'id',
            hidden: true
        }],
        tbar: ['->', {
            text: '<i class="icon icon-plus"></i> ' + _('add'),
            cls: 'primary-button',
            handler: this.addEntry,
            scope: this
        }],
        listeners: {
            render: {
                fn: this.renderListener,
                scope: this
            },
            // Fired after the record contains the new value, the editor change event is fired before
            afteredit: {
                fn: this.saveValue,
                scope: this
            }
        }
    });
    ResSaveSort.grid.Systemsetting.superclass.constructor.call(this, config);
};
Ext.extend(ResSaveSort.grid.Systemsetting, MODx.grid.LocalGrid, {
    windows: {},
    // Returns null, if the value is not a JSON encoded array of objects
    decodeValue: function (value) {
        if (!value || !String(value).trim()) {
            return [];
        }
        try {
            var entries = Ext.util.JSON.decode(value);
            var isValid = Ext.isArray(entries) && entries.every(function (entry) {
                return Ext.isObject(entry);
            });
            return isValid ? entries : null;
        } catch (e) {
            return null;
        }
    },
    getMenu: function () {
        var m = [];
        m.push({
            text: _('remove'),
            handler: this.removeEntry
        });
        return m;
    },
    addEntry: function () {
        var ds = this.getStore();
        var r = new ds.recordType({
            targetwidth: '',
            targetheight: '',
            targetRatio: ''
        });
        this.getStore().insert(0, r);
        this.getView().refresh();
        this.getSelectionModel().selectRow(0);
    },
    removeEntry: function () {
        Ext.Msg.confirm(_('remove') || '', _('confirm_remove') || '', function (e) {
            if (e === 'yes') {
                var rows = this.getSelectionModel().getSelections();
                if (!rows.length) {
                    return false;
                }
                this.getStore().remove(rows);
                this.getView().refresh();
                this.saveValue();
            }
        }, this);
    },
    renderListener: function (grid, a, b, c) {
        new Ext.dd.DropTarget(grid.container, {
            copy: false,
            ddGroup: this.ident + '-systemsetting-grid-dd',
            notifyDrop: function (dd, e, data) {
                var ds = grid.store;
                var sm = grid.getSelectionModel();
                var rows = sm.getSelections();

                var dragData = dd.getDragData(e);
                if (dragData) {
                    var cindex = dragData.rowIndex;
                    if (typeof (cindex) !== "undefined") {
                        for (var i = 0; i < rows.length; i++) {
                            ds.remove(ds.getById(rows[i].id));
                        }
                        ds.insert(cindex, data.selections);
                        sm.clearSelections();
                    }
                }
                grid.getView().refresh();
                grid.saveValue();
            }
        });
        this.add(this.hiddenField);
        if (this.invalidValue === null) {
            this.saveValue();
        } else {
            this.hiddenField.setValue(this.invalidValue);
            MODx.msg.alert(_('error'), _('ressavesort.invalid_value') + '<br><br><code>' + Ext.util.Format.htmlEncode(this.invalidValue) + '</code>');
        }
    },
    buttonColumnRenderer: function (value, metaData) {
        metaData.css = 'x-grid-cell-icons';
        var values = {
            action_buttons: [{
                className: 'remove',
                icon: 'trash-o',
                text: _('remove')
            }]
        };
        return this.buttonColumnTpl.apply(values);
    },
    onClick: function (e) {
        var t = e.getTarget();
        var elm = t.className.split(' ')[0];
        if (elm === 'icon') {
            var act = t.className.split(' ')[1];
            var record = this.getSelectionModel().getSelected();
            this.menu.record = record.data;
            switch (act) {
                case 'remove':
                    this.removeEntry(record, e);
                    break;
                default:
                    break;
            }
        }
    },
    saveValue: function () {
        var value = [];
        Ext.each(this.getStore().getRange(), function (record) {
            var entry = {
                sortby: record.data.sortby,
                sortdir: record.data.sortdir,
                sortcontainer: record.data.sortcontainer
            };
            // Don't save a blank row, it would sort every container
            var isBlank = Object.keys(entry).every(function (key) {
                return entry[key] === undefined || entry[key] === null || String(entry[key]).trim() === '';
            });
            if (!isBlank) {
                value.push(entry);
            }
        });
        this.hiddenField.setValue(Ext.util.JSON.encode(value));
    }
});
Ext.reg('ressavesort-systemsetting-grid', ResSaveSort.grid.Systemsetting);
