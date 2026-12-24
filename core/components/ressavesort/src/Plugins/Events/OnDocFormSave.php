<?php
/**
 * @package ressavesort
 * @subpackage plugin
 */

namespace TreehillStudio\ResSaveSort\Plugins\Events;

use Collator;
use modResource;
use modTemplateVar;
use TreehillStudio\ResSaveSort\Plugins\Plugin;
use xPDO;

class OnDocFormSave extends Plugin
{
    public function process()
    {
        /** @var modResource $resource */
        $resource = $this->scriptProperties['resource'];
        $parent = $resource->get('parent');

        $sorts = json_decode($this->modx->getOption('ressavesort.sorts', null, ''), true);
        if ($sorts) {
            foreach ($sorts as $sort) {
                $sortBy = $this->modx->getOption('sortby', $sort, 'pagetitle', true);
                $sortDir = $this->modx->getOption('sortdir', $sort, 'asc', true);
                $sortContainer = $this->modx->getOption('sortcontainer', $sort, $parent, true);

                // Skip empty and text entries, they would be read as the root (0)
                $sortContainer = array_filter(array_map('trim', explode(',', $sortContainer)), 'ctype_digit');
                $sortContainer = array_map('intval', $sortContainer);

                if (in_array($parent, $sortContainer, true)) {
                    $menuindex = 0;
                    foreach ($this->getSortedSiblings($parent, $sortBy, $sortDir) as $sibling) {
                        $sibling->set('menuindex', $menuindex);
                        $sibling->save();
                        $menuindex++;
                    }
                }
            }
        }
    }

    /**
     * Get the children of a container in the configured order
     *
     * @param int $parent
     * @param string $sortBy A resource field or a template variable name prefixed by `tv.`
     * @param string $sortDir
     * @return iterable|modResource[]
     */
    protected function getSortedSiblings($parent, $sortBy, $sortDir)
    {
        $c = $this->modx->newQuery('modResource');
        $c->where(['parent' => $parent]);

        if (substr($sortBy, 0, 3) != 'tv.') {
            $c->sortby($sortBy, $sortDir);
            return $this->modx->getIterator('modResource', $c);
        }

        /** @var modTemplateVar $tv */
        $tv = $this->modx->getObject('modTemplateVar', ['name' => substr($sortBy, 3)]);
        if (!$tv) {
            $this->modx->log(xPDO::LOG_LEVEL_ERROR, 'Template variable ' . substr($sortBy, 3) . ' not found!', '', 'ResSaveSort Plugin');
            return [];
        }

        // Keep the current order for equal values
        $c->sortby('menuindex');
        $c->sortby('id');
        $siblings = array_values($this->modx->getCollection('modResource', $c));
        $values = $this->getTvValues($tv, $siblings);

        $collator = class_exists('Collator') ? new Collator($this->modx->getOption('locale', null, '') ?: 'root') : null;
        if ($collator) {
            $collator->setAttribute(Collator::NUMERIC_COLLATION, Collator::ON);
        }
        $direction = in_array(strtoupper($sortDir), ['DESC', 'DESCENDING']) ? -1 : 1;

        $order = array_keys($siblings);
        usort($order, function ($a, $b) use ($values, $collator, $direction) {
            $x = $values[$a];
            $y = $values[$b];
            if (is_numeric($x) && is_numeric($y)) {
                $result = (float)$x <=> (float)$y;
            } else {
                $result = $collator ? $collator->compare($x, $y) : strnatcasecmp($x, $y);
            }
            return ($result * $direction) ?: ($a <=> $b);
        });

        return array_map(function ($key) use ($siblings) {
            return $siblings[$key];
        }, $order);
    }

    /**
     * Get the template variable value of each resource, including default values and bindings
     *
     * @param modTemplateVar $tv
     * @param modResource[] $resources
     * @return string[]
     */
    protected function getTvValues($tv, $resources)
    {
        $templates = [];
        foreach ($this->modx->getIterator('modTemplateVarTemplate', ['tmplvarid' => $tv->get('id')]) as $tvTemplate) {
            $templates[] = $tvTemplate->get('templateid');
        }

        // Processing bindings could set the current resource
        $currentResource = $this->modx->resource;
        $values = [];
        foreach ($resources as $key => $resource) {
            $id = $resource->get('id');
            // The default value only applies, if the template variable is assigned to the template
            $stored = $this->modx->getCount('modTemplateVarResource', ['tmplvarid' => $tv->get('id'), 'contentid' => $id]);
            if ($stored || in_array($resource->get('template'), $templates)) {
                $this->modx->resource = $resource;
                $values[$key] = (string)$tv->processBindings($tv->getValue($id), $id);
            } else {
                $values[$key] = '';
            }
        }
        $this->modx->resource = $currentResource;

        return $values;
    }
}
