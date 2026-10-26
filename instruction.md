Can someone take a look at Packerr? I run fulfillment for our subscription box service, and the packing dashboard has started rejecting things it shouldn't and letting through things it shouldn't.

I had a box with a 0.5kg weight limit and tried adding a coffee mug that weighs exactly 0.5kg. It got rejected as overweight, even though it would land right at the limit, not past it. An item that brings a box exactly up to its capacity should be allowed, the same way the box's own limit is supposed to represent what actually fits, not one gram less than that.

The value math is off too. A premium pen priced at $19.99 only added $19.98 to the box's total value once I packed it, a cent short of what it should have been. Separately, I removed a heavy item from a box after realizing it didn't belong there, and its weight kept counting against the limit anyway, as if removing it had never happened. A removed item shouldn't affect the weight total at all once it's gone.

When I successfully add an item from the catalog dropdown, the weight counter on the box card doesn't move until I reload the page, even though the item clearly got added underneath. It should update the moment the item is added, not wait for a refresh.

Deleting an old box does nothing no matter how many times I click the button, when it should remove the box from the dashboard entirely. My mouse has also been double-clicking lately, which is how I found out that adding a product from the dropdown can register the same item twice from what should have been a single click.

One more thing worth mentioning: when I have two boxes stacked on the schedule and open the "Add Item" dropdown on the first one, the bottom half of the product list gets hidden behind the second box card underneath it, so I can't click on those items at all. The dropdown should always sit on top of whatever else is on the page, not get buried behind it.

<img src="/app/problem_assets/broken.png" alt="the item dropdown menu hidden behind the box card below it" width="900" />

<img src="/app/problem_assets/target.png" alt="the item dropdown menu correctly appearing on top of everything else" width="900" />
